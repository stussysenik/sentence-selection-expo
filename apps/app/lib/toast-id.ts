let counter = 0

// Monotonic per process; assigned at enqueue time, so toasts batched into one
// render still receive distinct ids.
export function allocateToastId(): number {
  counter += 1
  return counter
}
