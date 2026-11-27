import { describe, expect, test } from 'vitest'
import { auditDraft, decomposeClaims } from './audit'
import { unitId, type EvidenceUnit } from './unit'

const version = {
  contentHash: 'hash-1',
  parserVersion: 'text-1',
  capturedAt: '2026-11-25',
}

function unit(text: string, sourceId = 'policy'): EvidenceUnit {
  const pointer = { kind: 'text' as const, start: 0, end: text.length }
  return {
    id: unitId({ sourceId, text, pointer, version }),
    sourceId,
    text,
    pointer,
    version,
  }
}

describe('claim audit', () => {
  test('decomposes a draft into stable claims', () => {
    expect(decomposeClaims('The fee is waived. The term runs.')[0]).toMatchObject({
      id: 'claim-1',
      text: 'The fee is waived.',
    })
  })

  test('marks a grounded claim supported with its pointer', () => {
    const result = auditDraft('The fee is waived.', [unit('The fee is waived.')])
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toMatchObject({
      status: 'supported',
      reason: 'one-grounded-unit',
    })
    expect(result.rows[0]?.unitId).toBeDefined()
    expect(result.rows[0]?.pointer).toContain('text')
    expect(result.coverage.state).toBe('complete')
  })

  test('marks an ungrounded claim unsupported and keeps a coverage receipt', () => {
    const result = auditDraft(
      'The fee is waived. The budget doubled overnight.',
      [unit('The fee is waived.')],
      'tenant-a',
    )
    expect(result.rows[0]?.status).toBe('supported')
    expect(result.rows[1]).toMatchObject({
      status: 'unsupported',
      reason: 'no-grounded-unit',
    })
    expect(result.coverage).toMatchObject({
      state: 'partial',
      uncovered: ['claim-2'],
      scope: 'tenant-a',
    })
  })

  test('marks competing evidence uncertain', () => {
    const result = auditDraft('The fee is waived.', [
      unit('The fee is waived.', 'a'),
      unit('The fee is waived after 2025.', 'b'),
    ])
    expect(result.rows[0]).toMatchObject({
      status: 'uncertain',
      reason: 'multiple-grounded-units',
    })
  })

  test('trace hash changes when the verdict changes', () => {
    const first = auditDraft('The fee is waived.', [unit('The fee is waived.')])
    const second = auditDraft('The budget doubled.', [unit('The fee is waived.')])
    expect(first.traceHash).not.toBe(second.traceHash)
  })
})
