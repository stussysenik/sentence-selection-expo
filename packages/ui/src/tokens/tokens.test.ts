import { describe, expect, it } from 'vitest'
import {
  borders,
  colors,
  fonts,
  gray,
  layout,
  motion,
  radii,
  space,
  typeStyles,
} from '../../../../apps/app/lib/tokens'
import { carbonTokens } from './generated'

const groups = {
  gray,
  colors,
  fonts,
  typeStyles,
  space,
  layout,
  borders,
  radii,
  motion,
} as const

const mirror = carbonTokens as unknown as Record<string, unknown>

describe('carbon token mirror', () => {
  for (const [group, sourceValue] of Object.entries(groups)) {
    it(`${group} matches the source exactly`, () => {
      const expected = sourceValue as unknown as Record<string, unknown>
      const actual = (mirror[group] ?? {}) as Record<string, unknown>
      const mismatches = Object.keys(expected).flatMap((key) =>
        JSON.stringify(expected[key]) === JSON.stringify(actual[key])
          ? []
          : [
              `${group}.${key}: source=${JSON.stringify(expected[key])} mirror=${JSON.stringify(actual[key])}`,
            ],
      )

      expect(mismatches).toEqual([])
    })
  }

  it('mirrors only the known groups', () => {
    expect(Object.keys(carbonTokens).sort()).toEqual(Object.keys(groups).sort())
  })
})
