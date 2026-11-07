import { splitSentences } from './splitter'
import { normalizeText } from './text'
import type { IndexedSource, Sentence, Source } from './types'

const SOURCE_ID = /^[a-z0-9][a-z0-9-]*$/
const SENTENCE_ID = /^([a-z0-9][a-z0-9-]*)_s_(\d+)$/
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'hss_channel',
  'igshid',
  'mc_cid',
  'mc_eid',
  'msclkid',
  'ref',
  'ref_src',
  'source',
  'srsltid',
  'twclid',
])

export class InvalidSourceIdError extends Error {
  constructor(id: string) {
    super(`Invalid source id: ${id}`)
    this.name = 'InvalidSourceIdError'
  }
}

export class SourceIdCollisionError extends Error {
  constructor(id: string, firstUrl: string, nextUrl: string) {
    super(`Source id "${id}" collides: ${firstUrl} != ${nextUrl}`)
    this.name = 'SourceIdCollisionError'
  }
}

export function assertSourceId(id: string): void {
  if (!SOURCE_ID.test(id)) throw new InvalidSourceIdError(id)
}

export function sentenceIdFor(sourceId: string, index: number): string {
  assertSourceId(sourceId)
  return `${sourceId}_s_${index}`
}

export function parseSentenceId(
  id: string,
): { sourceId: string; index: number } | null {
  const match = SENTENCE_ID.exec(id)
  if (!match) return null
  return { sourceId: match[1] ?? '', index: Number(match[2]) }
}

export function normalizeSource(source: Source): Source {
  assertSourceId(source.id)
  return {
    ...source,
    url: canonicalizeUrl(source.url),
    title: source.title.replace(/\s+/g, ' ').trim() || source.id,
    text: normalizeText(source.text).trim(),
  }
}

export function canonicalizeUrl(raw: string): string {
  try {
    const url = new URL(raw.trim())
    url.hash = ''
    url.hostname = url.hostname.toLowerCase()
    url.protocol = url.protocol.toLowerCase()

    for (const key of [...url.searchParams.keys()]) {
      if (
        key.toLowerCase().startsWith('utm_') ||
        TRACKING_PARAMS.has(key.toLowerCase())
      ) {
        url.searchParams.delete(key)
      }
    }

    url.searchParams.sort()
    url.pathname = url.pathname.replace(/\/+$/, '') || '/'
    return url.toString()
  } catch {
    return raw.trim()
  }
}

function shortHash(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function sourceIdFromUrl(raw: string, fallback = 'source'): string {
  let host = ''
  let path = ''
  let query = ''

  try {
    const url = new URL(canonicalizeUrl(raw))
    host = url.hostname.replace(/^www\./i, '')
    path = url.pathname.replace(/\.[a-z0-9]+$/i, '')
    const search = url.searchParams.toString()
    if (search) query = `-${shortHash(search)}`
  } catch {
    host = fallback
  }

  const cleanHost = host
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const cleanPath = path
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const prefix = [cleanHost, cleanPath].filter(Boolean).join('-')

  const budget = Math.max(10, 60 - query.length)
  let truncatedPrefix = prefix
  if (prefix.length > budget) {
    const pathHash = `-${shortHash(prefix)}`
    truncatedPrefix = `${prefix.slice(0, budget - pathHash.length).replace(/-+$/, '')}${pathHash}`
  }

  const slug = `${truncatedPrefix || fallback.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'source'}${query}`
  return slug
}

export function indexSource(source: Source): IndexedSource {
  const normalized = normalizeSource(source)
  const sentences: Sentence[] = splitSentences(normalized.text).map(
    (span, index) => ({
      id: sentenceIdFor(normalized.id, index),
      text: span.text,
      start: span.start,
      end: span.end,
    }),
  )

  return { source: normalized, sentences }
}

export function indexSources(sources: Source[]): IndexedSource[] {
  const byUrl = new Map<string, IndexedSource>()
  const byId = new Map<string, string>()

  for (const source of sources) {
    const normalized = normalizeSource(source)
    const canonical = canonicalizeUrl(normalized.url)
    const existingUrl = byId.get(normalized.id)

    if (existingUrl !== undefined && existingUrl !== canonical) {
      throw new SourceIdCollisionError(normalized.id, existingUrl, canonical)
    }

    if (byUrl.has(canonical)) continue
    byId.set(normalized.id, canonical)
    byUrl.set(canonical, indexSource(normalized))
  }

  return [...byUrl.values()]
}
