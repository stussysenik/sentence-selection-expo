// Structured block derivation for the reader render (12B / source-page).
// One segmentation path shared by the sanitized render and the 10B anchored scroll:
// ranges are absolute offsets into the RAW source text, so selection anchors
// (computed on raw text) map onto blocks without translation.
//
// Sources are heterogeneous: extracted plain text/markdown (Exa text, Tavily
// content/raw_content) and raw HTML. HTML path first; when zero blocks come
// out, a plain-text/markdown fallback splits on blank lines (ranges preserved).

import { Parser } from 'htmlparser2'

import { sanitizeMarkup, sanitizeToText } from './sanitize'

export type BlockKind = 'paragraph' | 'list' | 'table' | 'figure' | 'heading'

export type SourceBlock = {
  id: string
  kind: BlockKind
  level?: number
  html: string
  text: string
  /** absolute [start, end) offsets into the raw source text */
  start: number
  end: number
}

const HEADING_RE = /^h([1-6])$/

type BlockSpec = { kind: BlockKind; level?: number }

function blockOpenTag(tag: string): BlockSpec | null {
  const heading = tag.match(HEADING_RE)
  if (heading) return { kind: 'heading', level: Number(heading[1]) }
  if (tag === 'ul' || tag === 'ol') return { kind: 'list' }
  if (tag === 'table') return { kind: 'table' }
  if (tag === 'figure') return { kind: 'figure' }
  if (tag === 'p' || tag === 'blockquote' || tag === 'pre')
    return { kind: 'paragraph' }
  if (tag === 'img') return { kind: 'figure' }
  return null
}

const MAX_BLOCKS = 400

function deriveFromHtml(raw: string): SourceBlock[] {
  const blocks: SourceBlock[] = []
  let parser: Parser | null = null

  let current: {
    tag: string
    spec: BlockSpec
    start: number
    innerStart: number
    stack: string[]
  } | null = null

  const flush = (end: number, closeStart: number | null) => {
    if (!current) return
    // a close-tag event can land endIndex one past the final byte; ranges are
    // absolute offsets into raw — clamp, never exceed
    end = Math.min(end, raw.length)
    const spec = current.spec
    const tag = current.tag
    const sliceEnd = closeStart ?? end
    const innerRaw = raw.slice(current.innerStart, sliceEnd)
    const isImgRoot = spec.kind === 'figure' && tag === 'img'
    let html: string
    let text: string
    if (tag === 'pre') {
      // code must render verbatim — escape everything, never re-parse
      text = sanitizeToText(innerRaw)
      html = `<pre>${escapeHtml(text)}</pre>`
    } else if (isImgRoot) {
      html = sanitizeMarkup(raw.slice(current.start, end))
      text = sanitizeToText(raw.slice(current.start, end))
    } else {
      html = sanitizeMarkup(innerRaw)
      text = sanitizeToText(innerRaw)
    }
    if (text.trim().length === 0 && !/<img\b/i.test(html)) {
      current = null
      return
    }
    const index = blocks.length + 1
    blocks.push({
      id: `b${index}`,
      kind: spec.kind,
      ...(spec.level !== undefined ? { level: spec.level } : {}),
      html,
      text,
      start: current.start,
      end,
    })
    current = null
  }

  const handler = {
    onopentag(name: string) {
      const spec = blockOpenTag(name)
      if (!parser) return
      const openStart = parser.startIndex ?? 0
      if (current) {
        // nested block region belongs to the enclosing block (figure/table/...)
        current.stack.push(name)
        return
      }
      if (spec && blocks.length < MAX_BLOCKS) {
        current = {
          tag: name,
          spec,
          start: openStart,
          innerStart: (parser.endIndex ?? openStart) + 1,
          stack: [name],
        }
      }
    },
    onclosetag(name: string) {
      if (!parser || !current) return
      while (
        current.stack.length &&
        current.stack[current.stack.length - 1] !== name
      ) {
        current.stack.pop()
      }
      current.stack.pop()
      if (current.stack.length === 0) {
        flush((parser.endIndex ?? raw.length) + 1, parser.startIndex ?? null)
      }
    },
    onerror() {
      // tolerate broken markup; caller falls back when zero blocks
    },
  }

  parser = new Parser(handler, {
    lowerCaseTags: true,
    lowerCaseAttributeNames: true,
  })
  parser.write(raw)
  parser.end()

  if (current) flush(raw.length, null)
  return blocks
}

const ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (ch) => ESCAPE[ch] ?? ch)
}

function deriveFromText(raw: string): SourceBlock[] {
  const blocks: SourceBlock[] = []
  let i = 0

  const lines: Array<{ text: string; start: number; end: number }> = []
  const lineRe = /.*(?:\n|$)/g
  let match: RegExpExecArray | null = lineRe.exec(raw)
  while (match !== null) {
    if (match[0].length === 0 && lineRe.lastIndex >= raw.length) break
    lines.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    })
    if (lineRe.lastIndex >= raw.length) break
    i += 1
    if (i > 100_000) break
    match = lineRe.exec(raw)
  }

  const pushParagraph = (
    parts: Array<{ text: string; start: number; end: number }>,
    kind: BlockKind,
    level?: number,
  ) => {
    const text = parts
      .map((p) => p.text.replace(/\n$/, '').trimEnd())
      .join(' ')
      .trim()
    if (!text) return
    const first = parts[0]
    const last = parts[parts.length - 1]
    if (!first || !last) return
    const start = first.start
    const end = last.end
    const item = {
      id: `b${blocks.length + 1}`,
      kind,
      ...(level !== undefined ? { level } : {}),
      html:
        kind === 'heading' && level
          ? `<h${level}>${escapeHtml(text)}</h${level}>`
          : escapeHtml(text),
      text,
      start,
      end,
    }
    blocks.push(item)
  }

  let buffer: Array<{ text: string; start: number; end: number }> = []
  let listBuffer: Array<{ text: string; start: number; end: number }> = []

  const flushParagraph = () => {
    if (buffer.length) pushParagraph(buffer, 'paragraph')
    buffer = []
  }
  const flushList = () => {
    if (!listBuffer.length) return
    const text = listBuffer
      .map((p) => p.text.trim().replace(/^[-*]\s*/, ''))
      .join(' ')
      .trim()
    const first = listBuffer[0]
    const last = listBuffer[listBuffer.length - 1]
    if (!first || !last) {
      listBuffer = []
      return
    }
    const start = first.start
    const end = last.end
    blocks.push({
      id: `b${blocks.length + 1}`,
      kind: 'list',
      html: `<ul>${listBuffer.map((p) => `<li>${escapeHtml(p.text.trim().replace(/^[-*]\s*/, ''))}</li>`).join('')}</ul>`,
      text,
      start,
      end,
    })
    listBuffer = []
  }

  for (const line of lines) {
    const t = line.text.replace(/\n$/, '')
    const trimmed = t.trim()

    // fold runs of >100KB defensively
    if (blocks.length >= MAX_BLOCKS) break

    if (trimmed === '') {
      flushParagraph()
      flushList()
      continue
    }

    const heading = t.match(/^(#{1,6})\s+(.*)$/)
    const headingMarks = heading?.[1]
    const headingText = heading?.[2]
    if (heading && headingMarks && headingText) {
      flushParagraph()
      flushList()
      const level = headingMarks.length
      blocks.push({
        id: `b${blocks.length + 1}`,
        kind: 'heading',
        level,
        html: `<h${level}>${escapeHtml(headingText.trim())}</h${level}>`,
        text: headingText.trim(),
        start: line.start,
        end: line.end,
      })
      continue
    }

    const bullet = t.match(/^\s*[-*]\s+/)
    if (bullet) {
      flushParagraph()
      listBuffer.push({ text: t, start: line.start, end: line.end })
      continue
    }

    flushList()
    buffer.push({ text: t, start: line.start, end: line.end })
  }

  flushParagraph()
  flushList()
  return blocks
}

// Tag-like opens a markup interpretation. When the HTML walker finds zero
// blocks on an input that still contains markup, the plain-text fallback must
// NOT split it — it would re-emit tags (including script bodies) as escaped
// visible text. Zero blocks → the client renders the raw text verbatim.
const TAG_LIKE = /<[a-zA-Z][a-zA-Z0-9-]*(\s|\/|>)/

export function deriveBlocks(raw: string): SourceBlock[] {
  const htmlBlocks = deriveFromHtml(raw)
  if (htmlBlocks.length > 0) return htmlBlocks
  if (TAG_LIKE.test(raw)) return []
  return deriveFromText(raw)
}
