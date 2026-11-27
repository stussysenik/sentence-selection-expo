/** Golden set v1. Each case is a trap the gates must catch. */

export type GoldenCase = {
  id: string
  trap: string
  sourceText: string
  span: string
  offset: number
  expect: 'pass' | 'fail'
}

export const GOLDEN_SET: readonly GoldenCase[] = [
  {
    id: 'g01-exact',
    trap: 'plain grounded span',
    sourceText: 'The term runs for twelve months from the effective date.',
    span: 'The term runs for twelve months from the effective date.',
    offset: 0,
    expect: 'pass',
  },
  {
    id: 'g02-not-in-source',
    trap: 'fabricated span',
    sourceText: 'The term runs for twelve months from the effective date.',
    span: 'The term runs for twenty four months.',
    offset: 0,
    expect: 'fail',
  },
  {
    id: 'g03-offset-mismatch',
    trap: 'right text, wrong offset',
    sourceText: 'Alpha sentence. Beta sentence. Gamma sentence.',
    span: 'Beta sentence.',
    offset: 0,
    expect: 'fail',
  },
  {
    id: 'g04-empty-span',
    trap: 'empty span',
    sourceText: 'Alpha sentence.',
    span: '   ',
    offset: 0,
    expect: 'fail',
  },
  {
    id: 'g05-negation',
    trap: 'context collapse',
    sourceText:
      'Prior to amendment, the fee was waived. However, not the fee was waived after 2025.',
    span: 'the fee was waived',
    offset: 20,
    expect: 'fail',
  },
  {
    id: 'g06-superseded',
    trap: 'superseded version',
    sourceText:
      'The 2023 policy applies. The 2025 policy supersedes the 2023 policy.',
    span: 'The 2023 policy applies.',
    offset: 0,
    expect: 'pass',
  },
]

export function goldenCaseUnit(candidate: GoldenCase) {
  return {
    id: `unit-${candidate.id}`,
    sourceId: 'golden',
    text: candidate.span,
    pointer: {
      kind: 'text' as const,
      start: candidate.offset,
      end: candidate.offset + candidate.span.length,
    },
    version: {
      contentHash: `golden-${candidate.id}`,
      parserVersion: 'evidence-1',
      capturedAt: '2026-11-25',
    },
  }
}
