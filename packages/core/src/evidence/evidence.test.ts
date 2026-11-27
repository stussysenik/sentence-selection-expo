import { describe, expect, test } from 'vitest'
import {
  DEFAULT_MANIFEST,
  GOLDEN_SET,
  ALL_EVIDENCE_GATES,
  answerId,
  contextGate,
  coverageReceipt,
  foldEvents,
  goldenCaseUnit,
  hashString,
  manifestHash,
  offsetGate,
  pointerGate,
  pointerLabel,
  replay,
  toSourceId,
  unitId,
  verifyUnit,
  type DecisionEvent,
} from './index'

describe('evidence units', () => {
  test('hashString is deterministic and dependency-free', () => {
    expect(hashString('same input')).toBe(hashString('same input'))
    expect(hashString('a')).not.toBe(hashString('b'))
    expect(hashString('')).toMatch(/^[0-9a-f]{16}$/)
  })

  test('unitId changes with text, pointer and parser version', () => {
    const unit = goldenCaseUnit(GOLDEN_SET[0]!)
    const id = unitId(unit)
    expect(unitId(unit)).toBe(id)
    expect(unitId({ ...unit, text: 'changed' })).not.toBe(id)
    expect(
      unitId({ ...unit, pointer: { kind: 'text', start: 1, end: 57 } }),
    ).not.toBe(id)
    expect(
      unitId({
        ...unit,
        version: { ...unit.version, parserVersion: 'evidence-2' },
      }),
    ).not.toBe(id)
  })

  test('pointer labels carry the human-facing address', () => {
    expect(pointerLabel({ kind: 'pdf', page: 14, start: 812, end: 871 })).toBe(
      'p.14 · chars 812–871',
    )
    expect(pointerLabel({ kind: 'timecode', startMs: 4200, endMs: 6500 })).toBe(
      '4.2s–6.5s',
    )
    expect(
      pointerLabel({
        kind: 'code',
        path: 'src/a.ts',
        startLine: 3,
        endLine: 9,
        blobHash: 'abcdef123456',
      }),
    ).toBe('src/a.ts:3–9 @abcdef12')
  })

  test('toSourceId produces a stable slug', () => {
    expect(toSourceId('Board Pack v3.PDF')).toBe('board-pack-v3')
    expect(toSourceId('###.pdf')).toMatch(/^source-[0-9a-f]{8}$/)
  })

  test('verifyUnit round-trips exact bytes', () => {
    const unit = goldenCaseUnit(GOLDEN_SET[0]!)
    expect(verifyUnit(unit, GOLDEN_SET[0]!.sourceText)).toEqual({
      ok: true,
      reason: 'verified',
    })
    expect(verifyUnit(unit, 'different text').reason).toBe('span-not-in-source')
  })
})

describe('golden set v1', () => {
  test('every trap is classified by the gate set', () => {
    for (const candidate of GOLDEN_SET) {
      const unit = goldenCaseUnit(candidate)
      const outcomes = [
        pointerGate(unit),
        offsetGate(unit, candidate.sourceText),
        contextGate(unit, candidate.sourceText, []),
      ]
      const passed = outcomes.every((outcome) => outcome.passed)
      expect(
        passed,
        `${candidate.id} (${candidate.trap}): ${JSON.stringify(outcomes)}`,
      ).toBe(candidate.expect === 'pass')
    }
  })

  test('the golden set covers the named traps', () => {
    expect(GOLDEN_SET.map((candidate) => candidate.trap)).toEqual([
      'plain grounded span',
      'fabricated span',
      'right text, wrong offset',
      'empty span',
      'context collapse',
      'superseded version',
    ])
    expect(ALL_EVIDENCE_GATES).toHaveLength(4)
  })
})

describe('trace and replay', () => {
  const at = '2026-11-25T00:00:00.000Z'
  const events: DecisionEvent[] = [
    {
      type: 'ingested',
      sourceId: 'golden',
      contentHash: 'h1',
      parserVersion: 'evidence-1',
      at,
    },
    { type: 'candidate', sourceId: 'golden', unitId: 'u1', rank: 1, at },
    {
      type: 'gate',
      unitId: 'u1',
      gate: 'G8_OFFSET',
      passed: true,
      reason: 'verified',
      at,
    },
    { type: 'selected', unitId: 'u1', at },
  ]

  test('the fold records the chain and a trace hash', () => {
    const state = foldEvents(events)
    expect(state.sourceIds).toEqual(['golden'])
    expect(state.candidates).toEqual(['u1'])
    expect(state.passed).toEqual(['u1'])
    expect(state.selected).toEqual(['u1'])
    expect(state.traceHash).toMatch(/^[0-9a-f]{16}$/)
  })

  test('replay accepts a matching trace', () => {
    const hash = foldEvents(events).traceHash
    expect(replay(events, hash)).toMatchObject({ ok: true, reason: 'replayed' })
  })

  test('replay rejects a tampered trace', () => {
    const hash = foldEvents(events).traceHash
    const tampered = [...events.slice(0, 2), events[3]!, events[2]!]
    expect(replay(tampered, hash)).toMatchObject({
      ok: false,
      reason: 'trace-hash-mismatch',
    })
  })

  test('replay rejects a selected unit with no gates', () => {
    const noGates = events.filter((event) => event.type !== 'gate')
    const hash = foldEvents(noGates).traceHash
    expect(replay(noGates, hash).reason).toBe('selected-without-gates:1')
  })

  test('manifest and answer ids are content addressed', () => {
    expect(manifestHash(DEFAULT_MANIFEST)).toBe(manifestHash(DEFAULT_MANIFEST))
    expect(answerId('bytes', DEFAULT_MANIFEST, 'tenant-a')).toBe(
      answerId('bytes', DEFAULT_MANIFEST, 'tenant-a'),
    )
    expect(answerId('bytes', DEFAULT_MANIFEST, 'tenant-a')).not.toBe(
      answerId('bytes', DEFAULT_MANIFEST, 'tenant-b'),
    )
  })
})

describe('coverage receipt', () => {
  test('distinguishes complete, partial and empty', () => {
    expect(coverageReceipt('s1', [], []).state).toBe('empty')
    expect(coverageReceipt('s1', ['a', 'b'], ['a'])).toMatchObject({
      state: 'partial',
      uncovered: ['b'],
    })
    expect(coverageReceipt('s1', ['a'], ['a']).state).toBe('complete')
  })
})
