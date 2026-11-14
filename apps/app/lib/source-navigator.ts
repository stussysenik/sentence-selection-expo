// Cited-navigator view-model (11A). Pure; the strip renders from this and
// the flash/scroll side effects live in the screen. Wraps announce per spec:
// next at the end "back to first cited block", prev at the start
// "back to last cited block" (verbatim text for the prev wrap is not fixed
// by the spec — journaled as chosen wording).
export type NavigatorDirection = 'prev' | 'next'
export type NavigatorStep = {
  readonly position: number
  readonly wrapped: 'first' | 'last' | null
}

export function initialPosition(count: number, anchorIndex: number | null): number {
  if (count <= 0) return 0
  if (anchorIndex === null || anchorIndex >= count) return 0
  return anchorIndex
}

export function stepNavigator(
  position: number,
  count: number,
  direction: NavigatorDirection,
): NavigatorStep {
  if (count <= 1) return { position: 0, wrapped: null }
  const clamped = Math.min(Math.max(position, 0), count - 1)
  if (direction === 'next') {
    return clamped === count - 1
      ? { position: 0, wrapped: 'first' }
      : { position: clamped + 1, wrapped: null }
  }
  return clamped === 0
    ? { position: count - 1, wrapped: 'last' }
    : { position: clamped - 1, wrapped: null }
}

export function wrapAnnouncement(wrapped: 'first' | 'last' | null): string | null {
  if (wrapped === 'first') return 'back to first cited block'
  if (wrapped === 'last') return 'back to last cited block'
  return null
}
