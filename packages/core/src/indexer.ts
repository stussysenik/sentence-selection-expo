import { splitSentences } from './splitter'
import { normalizeText } from './text'
import type { IndexedSource, Sentence, Source } from './types'

const SOURCE_ID = /^[a-z0-9][a-z0-9-]*$/
const SENTENCE_ID = /^([a-z0-9][a-z0-9-]*)_s_(\d+)$/
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'source',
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

export function sourceIdFromUrl(raw: string, fallback = 'source'): string {
  let host = ''
  let path = ''

  try {
    const url = new URL(raw)
    host = url.hostname.replace(/^www\./i, '')
    path = url.pathname.replace(/\.[a-z0-9]+$/i, '')
  } catch {
    host = fallback
  }

  const base = `${host}${path ? `-${path}` : ''}`
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

  return (
    slug || fallback.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'source'
  )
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
