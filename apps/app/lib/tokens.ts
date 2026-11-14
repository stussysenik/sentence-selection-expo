// Carbon v11 White theme, vendored (design D1). Every value carries its Carbon name;
// the token test fails on drift. Gray primitives are Carbon's White-theme steps.
export const gray = {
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
} as const

export const colors = {
  background: '#ffffff',
  layer: gray['10'],
  borderSubtle: gray['20'],
  borderStrong: gray['50'],
  borderMuted: gray['30'],
  textPrimary: gray['100'],
  textSecondary: gray['70'],
  textHelper: gray['60'],
  textPlaceholder: gray['70'],
  textDisabled: 'rgba(22,22,22,0.25)',
  action: '#0f62fe',
  actionPressed: '#0043ce',
  verified: '#24a148',
  error: '#da1e28',
  warning: '#f1c21b',
  highlight: '#d0e2ff',
} as const

export const fonts = {
  sans: {
    regular: 'IBMPlexSans_400Regular',
    semibold: 'IBMPlexSans_600SemiBold',
    italic: 'IBMPlexSans_400Regular_Italic',
  },
  mono: {
    regular: 'IBMPlexMono_400Regular',
  },
} as const

// Carbon productive roles (D2). Weight comes from the face alone; never pair with fontWeight.
export const typeStyles = {
  heading03: {
    fontFamily: fonts.sans.regular,
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0,
  },
  heading01: {
    fontFamily: fonts.sans.semibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.16,
  },
  body02: {
    fontFamily: fonts.sans.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyCompact02: {
    fontFamily: fonts.sans.regular,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodyCompact01: {
    fontFamily: fonts.sans.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.16,
  },
  body01: {
    fontFamily: fonts.sans.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.16,
  },
  label01: {
    fontFamily: fonts.sans.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.32,
  },
  code01: {
    fontFamily: fonts.mono.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.32,
  },
  code02: {
    fontFamily: fonts.mono.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.32,
  },
} as const

// Carbon 8pt layout scale (D3). 20pt spacing is deliberately absent.
export const space = {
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
} as const

export const layout = {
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
} as const

export const borders = {
  rule: 1,
  focusRing: 2,
  activeRule: 3,
} as const

// Radius 0 everywhere app-side; device chrome is not app UI (D5).
export const radii = {
  none: 0,
} as const

export const motion = {
  fast01: 70,
  fast02: 110,
  moderate01: 150,
  moderate02: 240,
  easing: [0.2, 0, 0.38, 0.9] as const,
} as const
