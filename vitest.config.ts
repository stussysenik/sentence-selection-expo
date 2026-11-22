import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'packages/**/*.test.ts',
      'packages/**/*.test.tsx',
      'apps/api/**/*.test.ts',
      'apps/app/**/*.test.ts',
      'apps/web/**/*.test.ts',
      'apps/web/**/*.test.tsx',
      'scripts/**/*.test.ts',
    ],
    environment: 'node',
    passWithNoTests: false,
    testTimeout: 15_000,
  },
})
