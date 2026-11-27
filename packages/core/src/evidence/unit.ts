/** Immutable evidence primitives. No I/O: the same code runs in the API, web and native. */

export type TextPointer = { kind: 'text'; start: number; end: number }
export type PdfPointer = { kind: 'pdf'; page: number; start: number; end: number }
export type BBoxPointer = {
  kind: 'bbox'
  page: number
  x: number
  y: number
  width: number
  height: number
}
export type TimecodePointer = { kind: 'timecode'; startMs: number; endMs: number }
export type DomPointer = { kind: 'dom'; path: string; start: number; end: number }
export type CodePointer = {
  kind: 'code'
  path: string
  startLine: number
  endLine: number
  blobHash: string
}

export type Pointer =
  | TextPointer
  | PdfPointer
  | BBoxPointer
  | TimecodePointer
  | DomPointer
  | CodePointer

export type SourceVersion = {
  contentHash: string
  parserVersion: string
  capturedAt: string
  label?: string
}

export type EvidenceUnit = {
  id: string
  sourceId: string
  text: string
  pointer: Pointer
  version: SourceVersion
  neighbors?: readonly string[]
}

/** Deterministic, dependency-free content hash shared by every platform. */
export function hashString(value: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0
    h2 = Math.imul(h2 + code, 0x85ebca6b) >>> 0
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`
}

export function pointerLabel(pointer: Pointer): string {
  switch (pointer.kind) {
    case 'text':
      return `chars ${pointer.start}–${pointer.end}`
    case 'pdf':
      return `p.${pointer.page} · chars ${pointer.start}–${pointer.end}`
    case 'bbox':
      return `p.${pointer.page} · ${pointer.x},${pointer.y} ${pointer.width}×${pointer.height}`
    case 'timecode':
      return `${(pointer.startMs / 1000).toFixed(1)}s–${(pointer.endMs / 1000).toFixed(1)}s`
    case 'dom':
      return `${pointer.path} · chars ${pointer.start}–${pointer.end}`
    case 'code':
      return `${pointer.path}:${pointer.startLine}–${pointer.endLine} @${pointer.blobHash.slice(0, 8)}`
  }
}

export function unitId(unit: {
  sourceId: string
  text: string
  pointer: Pointer
  version: SourceVersion
}): string {
  return hashString(
    JSON.stringify([
      unit.sourceId,
      unit.text,
      pointerLabel(unit.pointer),
      unit.version.contentHash,
      unit.version.parserVersion,
    ]),
  )
}

export type Verification = { ok: boolean; reason: string }

/** A unit is valid only when its span round-trips to the source bytes. */
export function verifyUnit(unit: EvidenceUnit, sourceText: string): Verification {
  if (unit.text.trim().length === 0) return { ok: false, reason: 'empty-span' }
  if (!sourceText.includes(unit.text))
    return { ok: false, reason: 'span-not-in-source' }
  if (unit.pointer.kind === 'text') {
    const sliced = sourceText.slice(unit.pointer.start, unit.pointer.end)
    if (sliced !== unit.text) return { ok: false, reason: 'offset-mismatch' }
  }
  return { ok: true, reason: 'verified' }
}

export function toSourceId(name: string): string {
  const base = name.replace(/\.[^.]+$/, '')
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return slug.length > 0 ? slug : `source-${hashString(name).slice(0, 8)}`
}
