import { describe, expect, test } from 'vitest'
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
} from './tokens'

// Exact Carbon v11 White-theme values (change D1). A casual edit here is a
// system change; it must fail loudly instead of drifting visually.
describe('carbon white tokens', () => {
  test('gray primitives are Carbon White steps', () => {
    expect(gray).toEqual({
      '10': '#f4f4f4',
      '20': '#e0e0e0',
      '30': '#c6c6c6',
      '40': '#a8a8a8',
      '50': '#8d8d8d',
      '60': '#6f6f6f',
      '70': '#525252',
      '80': '#393939',
      '90': '#262626',
      '100': '#161616',
    })
  })

  test('semantic colors carry exact hex', () => {
    expect(colors).toEqual({
      background: '#ffffff',
      layer: '#f4f4f4',
      borderSubtle: '#e0e0e0',
      borderStrong: '#8d8d8d',
      borderMuted: '#c6c6c6',
      textPrimary: '#161616',
      textSecondary: '#525252',
      textHelper: '#6f6f6f',
      textPlaceholder: '#525252',
      textDisabled: 'rgba(22,22,22,0.25)',
      action: '#0f62fe',
      actionPressed: '#0043ce',
      verified: '#24a148',
      error: '#da1e28',
      warning: '#f1c21b',
      highlight: '#d0e2ff',
    })
  })

  test('type roles carry exact Carbon metrics', () => {
    expect(typeStyles).toEqual({
      heading03: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 20,
        lineHeight: 28,
        letterSpacing: 0,
      },
      heading01: {
        fontFamily: 'IBMPlexSans_600SemiBold',
        fontSize: 14,
        lineHeight: 20,
        letterSpacing: 0.16,
      },
      body02: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 16,
        lineHeight: 24,
        letterSpacing: 0,
      },
      bodyCompact02: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 16,
        lineHeight: 22,
        letterSpacing: 0,
      },
      bodyCompact01: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 14,
        lineHeight: 18,
        letterSpacing: 0.16,
      },
      body01: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 14,
        lineHeight: 20,
        letterSpacing: 0.16,
      },
      label01: {
        fontFamily: 'IBMPlexSans_400Regular',
        fontSize: 12,
        lineHeight: 16,
        letterSpacing: 0.32,
      },
      code01: {
        fontFamily: 'IBMPlexMono_400Regular',
        fontSize: 12,
        lineHeight: 16,
        letterSpacing: 0.32,
      },
      code02: {
        fontFamily: 'IBMPlexMono_400Regular',
        fontSize: 14,
        lineHeight: 20,
        letterSpacing: 0.32,
      },
    })
  })

  test('font faces are the bundled Plex faces', () => {
    expect(fonts).toEqual({
      sans: {
        regular: 'IBMPlexSans_400Regular',
        semibold: 'IBMPlexSans_600SemiBold',
        italic: 'IBMPlexSans_400Regular_Italic',
      },
      mono: { regular: 'IBMPlexMono_400Regular' },
    })
  })

  test('layout uses the 8pt scale; 20pt is absent', () => {
    expect(space).toEqual({
      '2': 2,
      '4': 4,
      '8': 8,
      '12': 12,
      '16': 16,
      '24': 24,
      '32': 32,
      '40': 40,
      '48': 48,
      '64': 64,
    })
    expect(Object.values(space)).not.toContain(20)
    expect(layout).toEqual({
      gutter: 16,
      gutterWide: 24,
      section: 24,
      inner: 8,
      control: 48,
      row: 64,
      masthead: 48,
      chip: 20,
      chipLabel: 12,
      index: 24,
      maxWidth: 450,
      wideBreakpoint: 600,
    })
  })

  test('borders, radii, motion are exact', () => {
    expect(borders).toEqual({ rule: 1, focusRing: 2, activeRule: 3 })
    expect(radii).toEqual({ none: 0 })
    expect(motion).toEqual({
      fast01: 70,
      fast02: 110,
      moderate01: 150,
      moderate02: 240,
      easing: [0.2, 0, 0.38, 0.9],
    })
  })

  test('no component role carries a synthetic weight (face owns the weight)', () => {
    for (const [name, role] of Object.entries(typeStyles)) {
      expect(Object.keys(role), `${name} must not set fontWeight`).not.toContain(
        'fontWeight',
      )
    }
  })
})
