import { createTamagui } from '@tamagui/core'
import { carbonTokens as carbon } from './generated'

const numericScale = (values: Record<string, number>) => values

export const tamaguiConfig = createTamagui({
  tokens: {
    color: {
      ...carbon.gray,
      ...carbon.colors,
    },
    space: numericScale(carbon.space),
    size: {
      ...numericScale(carbon.space),
      control: carbon.layout.control,
      row: carbon.layout.row,
      masthead: carbon.layout.masthead,
      index: carbon.layout.index,
      measure: carbon.layout.maxWidth,
    },
    radius: { zero: carbon.radii.none },
    zIndex: { base: 0, raised: 1, overlay: 2 },
  },
  themes: {
    light: {
      background: carbon.colors.background,
      backgroundHover: carbon.gray['10'],
      backgroundPress: carbon.gray['20'],
      backgroundFocus: carbon.colors.highlight,
      color: carbon.colors.textPrimary,
      colorMuted: carbon.colors.textSecondary,
      colorSubtle: carbon.colors.textHelper,
      colorDisabled: carbon.colors.textDisabled,
      borderColor: carbon.colors.borderSubtle,
      borderColorHover: carbon.colors.borderMuted,
      borderColorFocus: carbon.colors.action,
      placeholderColor: carbon.colors.textPlaceholder,
      shadowColor: carbon.gray['30'],
    },
  },
  fonts: {
    body: {
      family: 'IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif',
      size: { 1: 12, 2: 14, 3: 16, 4: 20 },
      lineHeight: { 1: 16, 2: 20, 3: 24, 4: 28 },
      letterSpacing: { 1: 0.32, 2: 0.16, 3: 0, 4: 0 },
    },
    mono: {
      family: 'IBM Plex Mono, ui-monospace, SFMono-Regular, monospace',
      size: { 1: 12, 2: 14 },
      lineHeight: { 1: 16, 2: 20 },
      letterSpacing: { 1: 0.32, 2: 0.32 },
    },
  },
  media: {
    wide: { minWidth: carbon.layout.wideBreakpoint },
  },
})

export type TamaguiConfigType = typeof tamaguiConfig

declare module '@tamagui/core' {
  interface TamaguiCustomConfig extends TamaguiConfigType {}
}
