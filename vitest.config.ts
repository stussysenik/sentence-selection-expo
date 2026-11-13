import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'packages/**/*.test.ts',
      'apps/api/**/*.test.ts',
      'apps/app/**/*.test.ts',
    ],
    environment: 'node',
    passWithNoTests: false,
    testTimeout: 15_000,
  },
})
