export function StatusLine({ state, message }: { state: string; message: string }) {
  return (
    <p
      role="status"
      aria-live="polite"
      data-state={state}
      className="min-h-5 text-xs leading-4 text-muted"
    >
      {message}
    </p>
  )
}
