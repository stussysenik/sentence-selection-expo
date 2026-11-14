// A1 contract (docs/mocks/2026-11-14-open-decisions): a toast body is never a
// URL. API failure text can carry request URLs; strip them before render and
// before the announce fires.
const URLISH = /(?:https?:\/\/|www\.)[^\s)]+/gi

export function scrubUrlish(text: string): string {
  return text.replace(URLISH, '…').replace(/\s+/g, ' ').trim()
}
