import type { EvidenceUnit, SourceVersion } from '@repo/core'

export type FileKind =
  | 'pdf'
  | 'image'
  | 'audio'
  | 'video'
  | 'html'
  | 'text'
  | 'repo'

export type IngestInput = {
  name: string
  bytes: Uint8Array
  sidecar?: string
  asr?: boolean
  now?: () => string
}

export type IngestOutput = {
  kind: FileKind
  sourceId: string
  text: string
  units: EvidenceUnit[]
  issues: readonly string[]
  parserVersion: string
  version: SourceVersion
}

export type Adapter = {
  kind: FileKind
  accepts: (name: string) => boolean
  ingest: (input: IngestInput) => Promise<IngestOutput>
}

export class UnsupportedFormatError extends Error {
  constructor(readonly fileName: string) {
    super(`Unsupported format: ${fileName}`)
    this.name = 'UnsupportedFormatError'
  }
}
