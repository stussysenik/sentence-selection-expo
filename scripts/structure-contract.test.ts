import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../', import.meta.url))

const filesIn = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isFile() ? [`${dir}/${entry.name}`] : [],
  )

describe('opinionated structure', () => {
  it('gives every package one public entry point', () => {
    const missing = readdirSync(join(root, 'packages'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `packages/${entry.name}/src/index.ts`)
      .filter((path) => !existsSync(join(root, path)))

    expect(missing).toEqual([])
  })

  it('requires a universal base for every platform override', () => {
    const overrides = [
      ...filesIn('apps/app/app'),
      ...filesIn('packages/ui/src/components'),
    ].filter((path) => /\.(web|native)\.tsx$/.test(path))

    const orphans = overrides.filter((path) => {
      const base = path.replace(/\.(web|native)\.tsx$/, '.tsx')
      return !existsSync(join(root, base))
    })

    expect(orphans).toEqual([])
  })

  it('keeps the Expo dev route isolated from existing screens', () => {
    const route = readFileSync(join(root, 'apps/app/app/dev-ui.tsx'), 'utf8')
    const imports = [...route.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(
      (match) => match[1],
    )

    expect(imports.sort()).toEqual(['@repo/ui', 'react-native'])
  })
})
