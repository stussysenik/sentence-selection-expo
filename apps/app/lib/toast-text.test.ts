import { describe, expect, test } from 'vitest'
import { scrubUrlish } from './toast-text'

describe('scrubUrlish', () => {
  test('strips an embedded http URL', () => {
    expect(scrubUrlish('failed: GET https://internal.example.com/api/select')).toBe(
      'failed: GET …',
    )
  })

  test('strips www-prefixed hosts', () => {
    expect(scrubUrlish('see www.example.com/docs for')).toBe('see … for')
  })

  test('collapses whitespace left by a removed URL', () => {
    expect(scrubUrlish('a https://x.test/b   c')).toBe('a … c')
  })

  test('keeps ordinary text untouched', () => {
    expect(scrubUrlish('Query copied to clipboard')).toBe(
      'Query copied to clipboard',
    )
  })

  test('drops userinfo-bearing URLs entirely', () => {
    expect(scrubUrlish('https://user:pass@example.com/secret')).toBe('…')
  })
})
