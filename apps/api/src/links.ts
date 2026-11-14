import { lookup } from 'node:dns/promises'
import type { LinkOutcome, Source } from '@repo/core'

const MAX_LINKS = 3
const MAX_URL_LENGTH = 2_048
const MAX_REDIRECTS = 3
const MAX_TEXT_CHARS = 6_000

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>
export type LookupFn = (hostname: string) => Promise<string>

export type LinkFetcherOptions = {
  enabled: boolean
  timeoutMs?: number
  maxBytes?: number
  fetchImpl?: FetchLike
  lookupImpl?: LookupFn
  now?: () => number
}

export type LinkResolution = {
  outcomes: LinkOutcome[]
  sources: Source[]
}

const URL_PATTERN = /https?:\/\/[^\s<>"')\]]+/g

export function detectUrls(query: string): string[] {
  const matches = query.match(URL_PATTERN) ?? []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?…]+$/u, '').trim()
    if (!cleaned) continue
    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(cleaned)
  }
  return out
}

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number)
  if (
    parts.length !== 4 ||
    parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)
  ) {
    return true
  }
  const [a, b] = parts as [number, number, number, number]
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a >= 224) return true
  return false
}

function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase()
  if (v === '::1' || v === '::') return true
  if (v.startsWith('fc') || v.startsWith('fd')) return true
  if (/^fe[89ab]/.test(v)) return true
  if (v.startsWith('::ffff:')) {
    const tail = v.slice('::ffff:'.length)
    if (tail.includes('.')) return isPrivateIPv4(tail)
    return true
  }
  return false
}

export function isBlockedAddress(address: string): boolean {
  if (!address) return true
  return address.includes(':') ? isPrivateIPv6(address) : isPrivateIPv4(address)
}

async function readLimited(
  response: Response,
  maxBytes: number,
): Promise<{ text: string } | { tooLarge: true }> {
  const body = response.body
  if (!body) {
    const text = await response.text()
    if (text.length > maxBytes) return { tooLarge: true }
    return { text }
  }
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined)
      return { tooLarge: true }
    }
    if (value) chunks.push(value)
  }
  const merged = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { text: new TextDecoder().decode(merged) }
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function titleOf(text: string, host: string): string {
  const match = /<title[^>]*>([^<]{0,200})<\/title>/i.exec(text)
  const title = match?.[1]?.trim()
  return title || host
}

async function resolveOne(
  originalUrl: string,
  options: Required<Pick<LinkFetcherOptions, 'timeoutMs' | 'maxBytes'>> &
    LinkFetcherOptions,
): Promise<{ outcome: LinkOutcome; source?: Source }> {
  const url = originalUrl
  if (!options.enabled) return { outcome: { url, status: 'disabled' } }
  if (url.length > MAX_URL_LENGTH) {
    return { outcome: { url, status: 'skipped', reason: 'too_long' } }
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const lookupImpl =
    options.lookupImpl ??
    (async (hostname: string) => {
      const { address } = await lookup(hostname)
      return address
    })

  let current = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let parsed: URL
    try {
      parsed = new URL(current)
    } catch {
      return { outcome: { url, status: 'unreadable', reason: 'bad_url' } }
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { outcome: { url, status: 'unreadable', reason: 'blocked_scheme' } }
    }
    if (parsed.username || parsed.password) {
      return { outcome: { url, status: 'unreadable', reason: 'credentials' } }
    }
    let address: string
    try {
      address = await lookupImpl(parsed.hostname)
    } catch {
      return { outcome: { url, status: 'unreadable', reason: 'dns' } }
    }
    if (isBlockedAddress(address)) {
      return { outcome: { url, status: 'unreadable', reason: 'blocked_address' } }
    }

    let response: Response
    try {
      response = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(options.timeoutMs),
        headers: {
          accept: 'text/*, text/html',
          'user-agent': 'sentence-selection-link-fetch/1.0',
        },
      })
    } catch (error) {
      const name = error instanceof Error ? error.name : ''
      if (name === 'TimeoutError' || name === 'AbortError') {
        return { outcome: { url, status: 'timeout', reason: 'timeout' } }
      }
      return { outcome: { url, status: 'unreadable', reason: 'network' } }
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location) {
        return {
          outcome: {
            url,
            status: 'unreadable',
            reason: 'redirect_without_location',
          },
        }
      }
      let next: string
      try {
        next = new URL(location, current).toString()
      } catch {
        return { outcome: { url, status: 'unreadable', reason: 'bad_redirect' } }
      }
      if (hop === MAX_REDIRECTS) {
        return {
          outcome: { url, status: 'unreadable', reason: 'too_many_redirects' },
        }
      }
      current = next
      continue
    }

    if (!response.ok) {
      return {
        outcome: { url, status: 'unreadable', reason: `http_${response.status}` },
      }
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase()
    if (!contentType.startsWith('text/')) {
      return {
        outcome: {
          url,
          status: 'bad_content_type',
          reason: contentType.split(';')[0] || 'unknown',
        },
      }
    }

    const body = await readLimited(response, options.maxBytes)
    if ('tooLarge' in body) {
      return {
        outcome: {
          url,
          status: 'too_large',
          reason: `max_${options.maxBytes}_bytes`,
        },
      }
    }

    const text = body.text.slice(0, MAX_TEXT_CHARS)
    const host = parsed.hostname
    const source: Source = {
      id: `link-${fnv1a(current)}`,
      url: current,
      title: titleOf(text, host),
      text,
      provider: 'link',
      fetchedAt: new Date((options.now ?? Date.now)()).toISOString(),
    }
    return { outcome: { url, status: 'ok' }, source }
  }
  return { outcome: { url, status: 'unreadable', reason: 'too_many_redirects' } }
}

export async function resolveLinks(
  query: string,
  options: LinkFetcherOptions,
): Promise<LinkResolution> {
  const timeoutMs = options.timeoutMs ?? 8_000
  const maxBytes = options.maxBytes ?? 32_768
  const detected = detectUrls(query)
  const outcomes: LinkOutcome[] = []
  const sources: Source[] = []

  for (const [index, url] of detected.entries()) {
    if (index >= MAX_LINKS) {
      outcomes.push({ url, status: 'skipped', reason: 'cap' })
      continue
    }
    const { outcome, source } = await resolveOne(url, {
      ...options,
      timeoutMs,
      maxBytes,
    })
    outcomes.push(outcome)
    if (source) sources.push(source)
  }

  return { outcomes, sources }
}
