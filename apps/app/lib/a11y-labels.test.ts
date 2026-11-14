import { describe, expect, test } from 'vitest'
import { referenceRowLabel, threadRowLabel } from './a11y-labels'

describe('referenceRowLabel', () => {
  test('cited row names the reference, the title, and the host', () => {
    expect(
      referenceRowLabel({
        citation: 3,
        title: 'Carbon design system',
        url: 'https://www.example.com/docs/carbon',
      }),
    ).toBe('Reference 3: Carbon design system, example.com')
  })

  test('uncited row says so instead of inventing a number', () => {
    expect(
      referenceRowLabel({
        citation: null,
        title: 'Unused source',
        url: 'https://unused.test/page',
      }),
    ).toBe('Source: Unused source, unused.test, not cited')
  })

  test('a malformed url still produces a label', () => {
    expect(referenceRowLabel({ citation: 1, title: 'T', url: 'not a url' })).toBe(
      'Reference 1: T, not a url',
    )
  })
})

describe('threadRowLabel', () => {
  test('busy row announces what is opening', () => {
    expect(
      threadRowLabel({ name: 'Carbon theming', facts: '3 selected', busy: true }),
    ).toBe('Opening Carbon theming')
  })

  test('resting row reads the title and the facts, leaving Current to the state', () => {
    expect(
      threadRowLabel({
        name: 'Carbon theming',
        facts: '3 selected · 26 sources',
        busy: false,
      }),
    ).toBe('Carbon theming. 3 selected · 26 sources')
  })

  test('resting row without facts reads the title alone', () => {
    expect(threadRowLabel({ name: 'New thread', facts: null, busy: false })).toBe(
      'New thread',
    )
  })
})
