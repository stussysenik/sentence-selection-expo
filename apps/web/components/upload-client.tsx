'use client'

import {
  acceptedFormats,
  type FileKind,
  type UploadFile,
  type UploadState,
} from '@repo/ui'
import { UploadSurface } from '@repo/ui/upload-web'
import { useCallback, useState } from 'react'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8787'

const KIND_BY_EXT: Record<string, FileKind> = {
  pdf: 'pdf',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  tif: 'image',
  tiff: 'image',
  webp: 'image',
  bmp: 'image',
  mp3: 'audio',
  wav: 'audio',
  m4a: 'audio',
  aac: 'audio',
  ogg: 'audio',
  flac: 'audio',
  mp4: 'video',
  mov: 'video',
  m4v: 'video',
  webm: 'video',
  mkv: 'video',
  html: 'html',
  htm: 'html',
  xhtml: 'html',
  ts: 'repo',
  tsx: 'repo',
  js: 'repo',
  jsx: 'repo',
  py: 'repo',
  go: 'repo',
  rs: 'repo',
  java: 'repo',
  rb: 'repo',
  swift: 'repo',
  kt: 'repo',
}

const MEDIA = /\.(mp3|wav|m4a|aac|ogg|flac|mp4|mov|m4v|webm|mkv)$/i
const SUBTITLE = /\.(srt|vtt)$/i

function kindOf(name: string): FileKind {
  return KIND_BY_EXT[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'text'
}

function baseOf(name: string): string {
  return name.replace(/\.[^.]+$/, '').toLowerCase()
}

function primaryFiles(files: File[]): File[] {
  const mediaBases = new Set(
    files.filter((file) => MEDIA.test(file.name)).map((file) => baseOf(file.name)),
  )
  return files.filter(
    (file) =>
      !SUBTITLE.test(file.name) &&
      !(/\.txt$/i.test(file.name) && mediaBases.has(baseOf(file.name))),
  )
}

type IngestFile = {
  name: string
  kind: FileKind
  sourceId: string
  units: number
  unitIds: string[]
  issues: string[]
  quote: string | null
  pointer: string | null
  version: { parserVersion: string; contentHash: string; capturedAt: string }
}

type IngestResponse = {
  files: IngestFile[]
  errors: { name: string; reason: string }[]
  error?: string
}

export function UploadClient() {
  const [files, setFiles] = useState<UploadFile[]>([])
  const [state, setState] = useState<UploadState>('idle')
  const [errors, setErrors] = useState<{ name: string; reason: string }[]>([])

  const onFiles = useCallback(async (picked: File[]) => {
    if (picked.length === 0) return
    const primary = primaryFiles(picked)
    setErrors([])
    setFiles(
      primary.map((file, index) => ({
        id: `${file.name}-${index}`,
        name: file.name,
        kind: kindOf(file.name),
        detail: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        state: 'loading',
      })),
    )
    setState('loading')

    const form = new FormData()
    for (const file of picked) form.append('files', file)

    try {
      const response = await fetch(`${API}/api/ingest`, {
        method: 'POST',
        body: form,
      })
      const data = (await response.json()) as IngestResponse
      if (!response.ok) throw new Error(data.error ?? 'ingest_failed')

      const byName = new Map(data.files.map((file) => [file.name, file]))
      const mapped = primary.flatMap((file, index): UploadFile[] => {
        const result = byName.get(file.name)
        if (!result) return []
        return [
          {
            id: `${result.sourceId}-${index}`,
            name: result.name,
            kind: result.kind,
            detail: `${result.units} units · ${result.issues.length ? result.issues.join(', ') : 'verified'}`,
            state: result.units > 0 ? 'success' : 'empty',
            quote: result.quote ?? undefined,
            pointer: result.pointer ?? undefined,
            version: `${result.version.parserVersion} · ${result.version.contentHash.slice(0, 8)}`,
            capturedAt: result.version.capturedAt.slice(0, 10),
            unitIds: result.unitIds,
            issues: result.issues,
          },
        ]
      })
      setFiles(mapped)
      setErrors(data.errors)
      setState(
        mapped.some((file) => file.state === 'success') ? 'success' : 'empty',
      )
    } catch (error) {
      setState('error')
      setErrors([
        {
          name: 'Upload',
          reason: error instanceof Error ? error.message : 'upload_failed',
        },
      ])
    }
  }, [])

  return (
    <UploadSurface
      files={files}
      state={state}
      onFiles={onFiles}
      errors={errors}
      formats={acceptedFormats}
    />
  )
}
