import { Platform } from 'react-native'

export const colors = {
  ink: '#000000',
  paper: '#FFFFFF',
  muted: '#6B6B6B',
  line: '#D8D8D8',
  wash: '#F2F2F2',
  blue: '#0F62FE',
  error: '#DA1E28',
} as const

export const fonts = {
  sans: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'system-ui',
  }) as string,
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }) as string,
} as const

export const type = {
  micro: 10,
  label: 11,
  small: 12,
  body: 14,
  title: 18,
  display: 24,
} as const

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const

export const layout = {
  maxWidth: 980,
  sourceWidth: 820,
  masthead: 48,
  control: 24,
  input: 40,
} as const
