import { TARGET_MIN } from '../foundation/interaction'
import {
  acceptedFormats,
  FILE_NOUNS,
  UPLOAD_LABELS,
  type UploadFile,
  type UploadState,
} from './model'

const states: UploadState[] = ['idle', 'loading', 'success', 'empty', 'error']

const stateColor = (value: UploadState) =>
  value === 'success'
    ? 'text-verified'
    : value === 'error'
      ? 'text-error'
      : 'text-muted'

export function UploadSurface({
  files,
  state,
  onStateChange,
}: {
  files: UploadFile[]
  state: UploadState
  onStateChange?: (state: UploadState) => void
}) {
  const first = files.find((file) => file.quote !== undefined)

  return (
    <div className="flex flex-col gap-4 w-full">
      <section className="flex flex-col items-center justify-center gap-2 border border-line bg-paper p-8 min-h-[220px]">
        <p className="text-base font-semibold">Drop files here</p>
        <p className="text-xs text-muted">{acceptedFormats}</p>
        <div className="flex gap-2 mt-4 w-full max-w-[560px]">
          <input
            aria-label="Source path"
            placeholder="Paste a path"
            className="flex-1 border border-line bg-paper px-2 text-sm text-ink"
            style={{ minHeight: TARGET_MIN }}
          />
          <button
            type="button"
            className="bg-action px-4 text-sm text-white"
            style={{ minHeight: TARGET_MIN, minWidth: TARGET_MIN }}
          >
            Add source
          </button>
        </div>
      </section>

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
      </section>

      <section className="border border-line bg-paper p-8">
        <p className="text-xs font-semibold text-muted">Evidence</p>
        {first?.quote ? (
          <p className="mt-2 text-base leading-6">“{first.quote}”</p>
        ) : null}
        <p className="mono mt-2">
          {first?.name} · {first?.pointer} · {first?.version} · captured{' '}
          {first?.capturedAt}
        </p>
        <p role="status" className={`mt-3 text-xs ${stateColor(state)}`}>
          {UPLOAD_LABELS[state]}
        </p>
        <p className="mt-6 text-xs font-semibold text-muted">State</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {states.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onStateChange?.(value)}
              className="border border-line bg-paper px-3 text-xs"
              style={{
                minHeight: 32,
                backgroundColor: value === state ? '#d0e2ff' : undefined,
              }}
            >
              {UPLOAD_LABELS[value]}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
