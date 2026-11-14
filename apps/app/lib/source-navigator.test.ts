import { describe, expect, test } from 'vitest'

import {
  initialPosition,
  stepNavigator,
  wrapAnnouncement,
} from './source-navigator'

describe('initialPosition', () => {
  test('anchor index wins when in range', () => {
    expect(initialPosition(3, 2)).toBe(2)
  })
  test('null anchor starts at the first cited block', () => {
    expect(initialPosition(3, null)).toBe(0)
  })
  test('out-of-range anchor falls back to 0', () => {
    expect(initialPosition(2, 5)).toBe(0)
  })
  test('empty cycle clamps to 0', () => {
    expect(initialPosition(0, 3)).toBe(0)
  })
})

describe('stepNavigator', () => {
  test('next advances without wrapping mid-list', () => {
    expect(stepNavigator(0, 3, 'next')).toEqual({ position: 1, wrapped: null })
    expect(stepNavigator(1, 3, 'next')).toEqual({ position: 2, wrapped: null })
  })
  test('next at last wraps to first and announces', () => {
    expect(stepNavigator(2, 3, 'next')).toEqual({ position: 0, wrapped: 'first' })
  })
  test('prev at first wraps to last and announces', () => {
    expect(stepNavigator(0, 3, 'prev')).toEqual({ position: 2, wrapped: 'last' })
  })
  test('prev mid-list steps back without wrapping', () => {
    expect(stepNavigator(1, 3, 'prev')).toEqual({ position: 0, wrapped: null })
  })
  test('out-of-range position clamps before stepping', () => {
    expect(stepNavigator(9, 3, 'next')).toEqual({ position: 0, wrapped: 'first' })
    expect(stepNavigator(-1, 3, 'prev')).toEqual({ position: 2, wrapped: 'last' })
  })
  test('single or empty cycle never wraps', () => {
    expect(stepNavigator(0, 1, 'next')).toEqual({ position: 0, wrapped: null })
    expect(stepNavigator(0, 0, 'prev')).toEqual({ position: 0, wrapped: null })
  })
})

describe('wrapAnnouncement', () => {
  test('first wrap carries the spec verbatim', () => {
    expect(wrapAnnouncement('first')).toBe('back to first cited block')
  })
  test('last wrap is the journaled sibling', () => {
    expect(wrapAnnouncement('last')).toBe('back to last cited block')
  })
  test('no wrap announces nothing', () => {
    expect(wrapAnnouncement(null)).toBeNull()
  })
})
