import { carbonTokens } from '../../packages/ui/src/tokens/generated'
import { defineConfig, presetWind3 } from 'unocss'

export default defineConfig({
  content: {
    filesystem: [
      'app/**/*.{ts,tsx}',
      'components/**/*.{ts,tsx}',
      'lib/**/*.{ts,tsx}',
      '../../packages/ui/src/**/*.{ts,tsx}',
    ],
  },
  presets: [presetWind3()],
  theme: {
    colors: {
      paper: carbonTokens.colors.background,
      ink: carbonTokens.colors.textPrimary,
      muted: carbonTokens.colors.textSecondary,
      line: carbonTokens.colors.borderSubtle,
      action: carbonTokens.colors.action,
      verified: carbonTokens.colors.verified,
      error: carbonTokens.colors.error,
      highlight: carbonTokens.colors.highlight,
    },
  },
  shortcuts: {
    page: 'mx-auto max-w-[450px] px-4 py-8 text-ink',
    'page-wide': 'mx-auto max-w-[980px] px-4 py-8 text-ink',
    mono: 'font-mono text-xs',
    'ad-slot':
      'flex justify-between border border-line bg-paper px-4 py-3 text-xs text-muted',
  },
})
