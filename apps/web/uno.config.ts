import { carbonTokens } from '../../packages/ui/src/tokens/generated'
import { defineConfig, presetWind3 } from 'unocss'

export default defineConfig({
  content: {
    filesystem: [
      'app/**/*.{ts,tsx}',
      'components/**/*.{ts,tsx}',
      'lib/**/*.{ts,tsx}',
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
    },
  },
  shortcuts: {
    page: 'mx-auto max-w-[450px] px-4 py-8 text-ink',
  },
})
