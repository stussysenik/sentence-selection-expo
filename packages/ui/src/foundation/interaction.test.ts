import { describe, expect, it } from 'vitest'
import {
  FEEDBACK_STATES,
  INTERACTION_DIMENSIONS,
  TARGET_MIN,
  UNIVERSAL_DESIGN,
} from './interaction'

describe('IxDF interaction foundation', () => {
  it('covers exactly the five interaction dimensions', () => {
    expect(Object.keys(INTERACTION_DIMENSIONS)).toEqual([
      'words',
      'visual',
      'space',
      'time',
      'behaviour',
    ])

    for (const value of Object.values(INTERACTION_DIMENSIONS)) {
      expect(value.label.length).toBeGreaterThan(0)
      expect(value.rule.length).toBeGreaterThan(0)
      expect(value.source.startsWith('IxDF')).toBe(true)
    }
  })

  it('covers the seven universal-design principles', () => {
    expect(Object.keys(UNIVERSAL_DESIGN)).toEqual([
      'equitableUse',
      'flexibility',
      'simpleUse',
      'perceptibleInformation',
      'errorTolerance',
      'minimalEffort',
      'sizeAndSpace',
    ])

    for (const value of Object.values(UNIVERSAL_DESIGN)) {
      expect(value.label.length).toBeGreaterThan(0)
      expect(value.check.length).toBeGreaterThan(0)
    }
  })

  it('pins the target floor to the Carbon control height', () => {
    expect(TARGET_MIN).toBe(48)
  })

  it('defines an announcement for every feedback state', () => {
    expect(Object.keys(FEEDBACK_STATES)).toEqual([
      'idle',
      'loading',
      'success',
      'error',
    ])

    for (const value of Object.values(FEEDBACK_STATES)) {
      expect(value.announcement.length).toBeGreaterThan(0)
    }
  })
})
