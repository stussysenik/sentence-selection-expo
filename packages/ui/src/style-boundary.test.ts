import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const forbidden = [/\bfrom\s+['"]unocss['"]/, /\bfrom\s+['"]@unocss\//, /\.css['"]/]
const skippedDirs = new Set(['node_modules', '.expo', 'dist', '.turbo'])

const collect = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    if (skippedDirs.has(entry.name)) return []
    const relative = `${dir}/${entry.name}`
    if (entry.isDirectory()) return collect(relative)
    if (!/\.tsx?$/.test(entry.name)) return []
    if (entry.name.endsWith('.web.tsx') || entry.name.endsWith('-generated.ts')) {
      return []
    }
    return [relative]
  })

const sources = [...collect('packages/ui/src'), ...collect('apps/app')]

describe('style boundary', () => {
  it('keeps Uno CSS and CSS imports out of shared and app source', () => {
    const violations = sources.flatMap((file) => {
      const text = readFileSync(join(root, file), 'utf8')
      return forbidden.filter((pattern) => pattern.test(text)).map(() => file)
    })

    expect(violations).toEqual([])
  })
})
