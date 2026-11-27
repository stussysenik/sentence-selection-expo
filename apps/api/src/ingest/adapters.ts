import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { parseDocument } from 'htmlparser2'
import {
  hashString,
  splitSentences,
  toSourceId,
  unitId,
  type EvidenceUnit,
  type Pointer,
  type SourceVersion,
} from '@repo/core'
import type { Transcriber } from './asr'
import { createLocalTranscriber } from './asr'
import type { Adapter, IngestInput } from './types'

const run = promisify(execFile)
const MAX_OUTPUT = 32 * 1024 * 1024

type Span = { text: string; start: number; end: number }

function versionOf(input: IngestInput, parserVersion: string): SourceVersion {
  const clock = input.now ?? (() => new Date().toISOString())
  return {
    contentHash: hashString(Buffer.from(input.bytes).toString('base64')),
    parserVersion,
    capturedAt: clock(),
  }
}

function makeUnits(
  sourceId: string,
  text: string,
  version: SourceVersion,
  pointerFor: (span: Span) => Pointer,
): EvidenceUnit[] {
  return splitSentences(text).map((span) => {
    const pointer = pointerFor(span)
    return {
      id: unitId({ sourceId, text: span.text, pointer, version }),
      sourceId,
      text: span.text,
      pointer,
      version,
    }
  })
}

async function withTempFile<T>(
  bytes: Uint8Array,
  ext: string,
  fn: (path: string) => Promise<T>,
): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'evidence-'))
  const path = join(dir, `source${ext}`)
  await writeFile(path, bytes)
  try {
    return await fn(path)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export function textAdapter(): Adapter {
  return {
    kind: 'text',
    accepts: (name) => /\.(txt|md|markdown|csv|json|log)$/i.test(name),
    async ingest(input) {
      const text = new TextDecoder().decode(input.bytes)
      const version = versionOf(input, 'text-1')
      return {
        kind: 'text',
        sourceId: toSourceId(input.name),
        text,
        units: makeUnits(toSourceId(input.name), text, version, (span) => ({
          kind: 'text',
          start: span.start,
          end: span.end,
        })),
        issues: text.trim() ? [] : ['empty-document'],
        parserVersion: 'text-1',
        version,
      }
    },
  }
}

type DomNode = {
  type: string
  data?: string
  name?: string
  children?: DomNode[]
  parent?: DomNode
}

function domPath(node: DomNode): string {
  const parts: string[] = []
  let current: DomNode | undefined = node
  while (current?.parent) {
    const parent: DomNode | undefined = current.parent
    const name = current.name
    if (name && parent.children) {
      const same = parent.children.filter((child: DomNode) => child.name === name)
      parts.unshift(`${name}[${same.indexOf(current) + 1}]`)
    }
    current = parent
  }
  return parts.join('/') || 'html'
}

function collectTextNodes(
  node: DomNode,
  out: { text: string; path: string }[],
): void {
  if (node.type === 'script' || node.type === 'style') return
  if (node.type === 'text' && node.data?.trim()) {
    out.push({ text: node.data, path: domPath(node) })
  }
  for (const child of node.children ?? []) collectTextNodes(child, out)
}

export function htmlAdapter(): Adapter {
  return {
    kind: 'html',
    accepts: (name) => /\.(html?|htm|xhtml)$/i.test(name),
    async ingest(input) {
      const doc = parseDocument(
        new TextDecoder().decode(input.bytes),
      ) as unknown as DomNode
      const nodes: { text: string; path: string }[] = []
      collectTextNodes(doc, nodes)
      const text = nodes.map((node) => node.text.trim()).join('\n')
      const sourceId = toSourceId(input.name)
      const version = versionOf(input, 'html-1')
      const units = nodes.flatMap((node) =>
        makeUnits(sourceId, node.text, version, (span) => ({
          kind: 'dom',
          path: node.path,
          start: span.start,
          end: span.end,
        })),
      )
      return {
        kind: 'html',
        sourceId,
        text,
        units,
        issues: units.length ? [] : ['empty-document'],
        parserVersion: 'html-1',
        version,
      }
    },
  }
}

export function splitPdfPages(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\f')
    .map((page) => page.trim())
    .filter((page) => page.length > 0)
}

export function pdfAdapter(): Adapter {
  return {
    kind: 'pdf',
    accepts: (name) => /\.pdf$/i.test(name),
    async ingest(input) {
      const raw = await withTempFile(input.bytes, '.pdf', async (path) => {
        const { stdout } = await run('pdftotext', ['-layout', path, '-'], {
          maxBuffer: MAX_OUTPUT,
        })
        return stdout
      })
      const pages = splitPdfPages(raw)
      const text = pages.join('\n')
      const sourceId = toSourceId(input.name)
      const version = versionOf(input, 'pdf-pdftotext-1')
      const units = pages.flatMap((page, index) =>
        makeUnits(sourceId, page, version, (span) => ({
          kind: 'pdf',
          page: index + 1,
          start: span.start,
          end: span.end,
        })),
      )
      return {
        kind: 'pdf',
        sourceId,
        text,
        units,
        issues: units.length ? [] : ['no-text-layer'],
        parserVersion: 'pdf-pdftotext-1',
        version,
      }
    },
  }
}

type OcrRow = {
  page: number
  block: number
  paragraph: number
  line: number
  left: number
  top: number
  width: number
  height: number
  word: string
}

export function parseTesseractTsv(tsv: string): OcrRow[] {
  return tsv
    .split('\n')
    .slice(1)
    .flatMap((line) => {
      const cells = line.split('\t')
      if (cells.length < 12) return []
      const word = cells[11]?.trim() ?? ''
      if (!word) return []
      return [
        {
          page: Number(cells[1]),
          block: Number(cells[2]),
          paragraph: Number(cells[3]),
          line: Number(cells[4]),
          left: Number(cells[6]),
          top: Number(cells[7]),
          width: Number(cells[8]),
          height: Number(cells[9]),
          word,
        },
      ]
    })
}

function ocrLines(rows: OcrRow[]): { text: string; pointer: Pointer }[] {
  const groups = new Map<string, OcrRow[]>()
  for (const row of rows) {
    const key = `${row.page}/${row.block}/${row.paragraph}/${row.line}`
    const group = groups.get(key) ?? []
    group.push(row)
    groups.set(key, group)
  }
  return [...groups.values()].map((group) => {
    const sorted = [...group].sort((a, b) => a.left - b.left)
    const left = Math.min(...sorted.map((row) => row.left))
    const top = Math.min(...sorted.map((row) => row.top))
    const right = Math.max(...sorted.map((row) => row.left + row.width))
    const bottom = Math.max(...sorted.map((row) => row.top + row.height))
    const first = sorted[0]
    return {
      text: sorted.map((row) => row.word).join(' '),
      pointer: {
        kind: 'bbox' as const,
        page: first?.page ?? 1,
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      },
    }
  })
}

export function imageAdapter(): Adapter {
  return {
    kind: 'image',
    accepts: (name) => /\.(png|jpe?g|tiff?|webp|bmp)$/i.test(name),
    async ingest(input) {
      const ext = input.name.match(/\.[a-z0-9]+$/i)?.[0] ?? '.png'
      const tsv = await withTempFile(input.bytes, ext, async (path) => {
        const { stdout } = await run('tesseract', [path, 'stdout', 'tsv'], {
          maxBuffer: MAX_OUTPUT,
        })
        return stdout
      })
      const lines = ocrLines(parseTesseractTsv(tsv))
      const text = lines.map((line) => line.text).join('\n')
      const sourceId = toSourceId(input.name)
      const version = versionOf(input, 'tesseract-1')
      const units = lines.map((line) => ({
        id: unitId({ sourceId, text: line.text, pointer: line.pointer, version }),
        sourceId,
        text: line.text,
        pointer: line.pointer,
        version,
      }))
      return {
        kind: 'image',
        sourceId,
        text,
        units,
        issues: units.length ? [] : ['no-ocr-text'],
        parserVersion: 'tesseract-1',
        version,
      }
    },
  }
}

export type TimedCue = { text: string; startMs: number; endMs: number }

export function parseClock(value: string): number {
  const match = value.match(/(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/)
  if (!match) return 0
  return (
    (Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000 +
    Number(match[4]!.padEnd(3, '0'))
  )
}

export function parseTimedTranscript(raw: string): TimedCue[] {
  const cues: TimedCue[] = []
  for (const block of raw.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const timeIndex = lines.findIndex((line) => line.includes('-->'))
    if (timeIndex < 0) continue
    const [from, to] = lines[timeIndex]!.split('-->').map((part) => part.trim())
    const body = lines.slice(timeIndex + 1).join(' ')
    if (!body || !from || !to) continue
    cues.push({ text: body, startMs: parseClock(from), endMs: parseClock(to) })
  }
  return cues
}

export function asrCues(result: {
  text: string
  chunks?: { timestamp?: [number, number]; text: string }[]
}): TimedCue[] {
  const timed = (result.chunks ?? [])
    .filter((chunk) => chunk.timestamp && chunk.timestamp[1] > chunk.timestamp[0])
    .map((chunk) => ({
      text: chunk.text.trim(),
      startMs: Math.round((chunk.timestamp?.[0] ?? 0) * 1000),
      endMs: Math.round((chunk.timestamp?.[1] ?? 0) * 1000),
    }))
    .filter((cue) => cue.text.length > 0)
  if (timed.length > 0) return timed

  const last = result.chunks?.at(-1)?.timestamp?.[1] ?? 0
  const spans = splitSentences(result.text)
  const total = last > 0 ? last * 1000 : spans.length * 5000
  return spans.map((span, index) => ({
    text: span.text,
    startMs: Math.round((total * index) / spans.length),
    endMs: Math.round((total * (index + 1)) / spans.length),
  }))
}

function transcriptAdapter(
  kind: 'audio' | 'video',
  transcriber: Transcriber,
): Adapter {
  return {
    kind,
    accepts:
      kind === 'audio'
        ? (name) => /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(name)
        : (name) => /\.(mp4|mov|m4v|webm|mkv)$/i.test(name),
    async ingest(input) {
      const issues: string[] = []
      let cues = input.sidecar?.trim() ? parseTimedTranscript(input.sidecar) : []

      if (cues.length === 0 && input.asr !== false) {
        try {
          const result = await transcriber(input.bytes, input.name)
          cues = asrCues(result)
          if (cues.length === 0) issues.push('asr-empty')
        } catch {
          issues.push('asr-unavailable')
        }
      } else if (cues.length === 0) {
        issues.push('transcript-required')
      }

      const text = cues.map((cue) => cue.text).join('\n')
      const sourceId = toSourceId(input.name)
      const parserVersion =
        cues.length > 0 && issues.length === 0
          ? 'whisper-tiny-en-1'
          : 'transcript-1'
      const version = versionOf(input, parserVersion)
      const units = cues.flatMap((cue) =>
        splitSentences(cue.text).map((span) => {
          const ratioStart = cue.text.length ? span.start / cue.text.length : 0
          const ratioEnd = cue.text.length ? span.end / cue.text.length : 1
          const pointer: Pointer = {
            kind: 'timecode',
            startMs: Math.round(
              cue.startMs + (cue.endMs - cue.startMs) * ratioStart,
            ),
            endMs: Math.round(cue.startMs + (cue.endMs - cue.startMs) * ratioEnd),
          }
          return {
            id: unitId({ sourceId, text: span.text, pointer, version }),
            sourceId,
            text: span.text,
            pointer,
            version,
          }
        }),
      )
      return {
        kind,
        sourceId,
        text,
        units,
        issues,
        parserVersion,
        version,
      }
    },
  }
}

export function audioAdapter(transcriber: Transcriber): Adapter {
  return transcriptAdapter('audio', transcriber)
}

export function videoAdapter(transcriber: Transcriber): Adapter {
  return transcriptAdapter('video', transcriber)
}

const CODE_EXTENSION =
  /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|rb|c|cpp|h|swift|kt)$/i

function codeBlocks(
  text: string,
): { text: string; startLine: number; endLine: number }[] {
  const lines = text.split('\n')
  const blocks: { text: string; startLine: number; endLine: number }[] = []
  let depth = 0
  let start = -1
  lines.forEach((line, index) => {
    if (
      start < 0 &&
      /[{:]\s*$/.test(line) &&
      /\b(def|function|class|func|fn|if|for|while|export|const|let|var|public|private|struct)\b/.test(
        line,
      )
    ) {
      start = index
    }
    if (start >= 0) {
      depth += (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0)
      if (depth <= 0) {
        blocks.push({
          text: lines
            .slice(start, index + 1)
            .join('\n')
            .trim(),
          startLine: start + 1,
          endLine: index + 1,
        })
        start = -1
        depth = 0
      }
    }
  })
  return blocks
}

export function codeAdapter(): Adapter {
  return {
    kind: 'repo',
    accepts: (name) => CODE_EXTENSION.test(name),
    async ingest(input) {
      const text = new TextDecoder().decode(input.bytes)
      const sourceId = toSourceId(input.name)
      const version = versionOf(input, 'code-blocks-1')
      const blobHash = version.contentHash
      const units = codeBlocks(text).map((block) => {
        const pointer: Pointer = {
          kind: 'code',
          path: input.name,
          startLine: block.startLine,
          endLine: block.endLine,
          blobHash,
        }
        return {
          id: unitId({ sourceId, text: block.text, pointer, version }),
          sourceId,
          text: block.text,
          pointer,
          version,
        }
      })
      return {
        kind: 'repo',
        sourceId,
        text,
        units,
        issues: units.length ? [] : ['no-code-blocks'],
        parserVersion: 'code-blocks-1',
        version,
      }
    },
  }
}

export function allAdapters(
  transcriber: Transcriber = createLocalTranscriber(),
): Adapter[] {
  return [
    textAdapter(),
    htmlAdapter(),
    pdfAdapter(),
    imageAdapter(),
    audioAdapter(transcriber),
    videoAdapter(transcriber),
    codeAdapter(),
  ]
}
