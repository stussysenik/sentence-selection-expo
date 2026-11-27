'use client'

import { TARGET_MIN } from '../foundation/interaction'
import {
  ACCEPT_ALL,
  FILE_NOUNS,
  UPLOAD_LABELS,
  type UploadFile,
  type UploadState,
} from './model'

export type UploadSurfaceProps = {
  files: UploadFile[]
  state: UploadState
  onFiles?: (files: File[]) => void
  errors?: readonly { name: string; reason: string }[]
  formats?: string
}

const stateColor = (value: UploadState) =>
  value === 'success'
    ? 'text-verified'
    : value === 'error'
      ? 'text-error'
      : 'text-muted'

export function UploadSurface({
  files,
  state,
  onFiles,
  errors = [],
  formats,
}: UploadSurfaceProps) {
  const evidence = files.find((file) => file.quote !== undefined)

  return (
    <div className="flex flex-col gap-4 w-full">
      <label
        className="flex flex-col items-center justify-center gap-2 border border-line bg-paper p-8 min-h-[220px]"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          onFiles?.(Array.from(event.dataTransfer.files))
        }}
      >
        <p className="text-base font-semibold">Drop files here</p>
        <p className="text-xs text-muted">
          {formats ?? ACCEPT_ALL.replace(/\./g, ' ').trim()}
        </p>
        <input
          aria-label="Source files"
          type="file"
          multiple
          accept={ACCEPT_ALL}
          className="mt-4 w-full max-w-[560px] border border-line bg-paper px-2 text-sm text-ink"
          style={{ minHeight: TARGET_MIN }}
          onChange={(event) => {
            onFiles?.(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
      </label>

      {errors.length > 0 ? (
        <section className="border border-error bg-paper p-4" role="alert">
          {errors.map((error) => (
            <p key={`${error.name}-${error.reason}`} className="text-xs text-error">
              {error.name} — {error.reason}
            </p>
          ))}
        </section>
      ) : null}

      <section className="border border-line bg-paper">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center gap-4 px-4 border-b border-line last:border-b-0"
            style={{ minHeight: 48 }}
          >
            <span className="text-xs text-muted w-16">{FILE_NOUNS[file.kind]}</span>
            <div className="flex-1 py-2">
              <p className="text-sm">{file.name}</p>
              <p className="text-xs text-muted">{file.detail}</p>
            </div>
            <span className={`text-xs ${stateColor(file.state)}`}>
              {UPLOAD_LABELS[file.state]}
            </span>
          </div>
        ))}
        {files.length === 0 ? (
          <p className="p-4 text-xs text-muted">No files in scope</p>
        ) : null}
      </section>

      <section className="border border-line bg-paper p-8">
        <p className="text-xs font-semibold text-muted">Evidence</p>
        {evidence?.quote ? (
          <p className="mt-2 text-base leading-6">“{evidence.quote}”</p>
        ) : (
          <p className="mt-2 text-sm text-muted">No verified sentence yet</p>
        )}
        <p className="mono mt-2">
          {evidence?.name} · {evidence?.pointer} · {evidence?.version} · captured{' '}
          {evidence?.capturedAt}
        </p>
        <p role="status" className={`mt-3 text-xs ${stateColor(state)}`}>
          {UPLOAD_LABELS[state]}
        </p>
      </section>
    </div>
  )
}
