import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

type Manifest = {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

const root = fileURLToPath(new URL('../', import.meta.url))

const readManifest = (path: string): Manifest =>
  JSON.parse(readFileSync(join(root, path), 'utf8')) as Manifest

const workspace = (['apps', 'packages'] as const).flatMap((group) =>
  readdirSync(join(root, group), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      dir: `${group}/${entry.name}`,
      file: `${group}/${entry.name}/package.json`,
    }))
    .filter(({ file }) => existsSync(join(root, file)))
    .map(({ dir, file }) => ({ dir, manifest: readManifest(file) })),
)

const appNames = new Set(
  workspace
    .filter(({ dir }) => dir.startsWith('apps/'))
    .map(({ manifest }) => manifest.name),
)

describe('workspace contract', () => {
  it('names every workspace package under the @repo scope', () => {
    const invalid = workspace
      .filter(({ manifest }) => !/^@repo\/[a-z0-9-]+$/.test(manifest.name ?? ''))
      .map(({ dir, manifest }) => `${dir}: ${manifest.name ?? '(missing)'}`)

    expect(invalid).toEqual([])
  })

  it('keeps dependencies one-way: no package depends on an application', () => {
    const edges = workspace.flatMap(({ dir, manifest }) =>
      Object.keys({
        ...manifest.dependencies,
        ...manifest.devDependencies,
      })
        .filter((dependency) => appNames.has(dependency))
        .map((dependency) => `${dir} -> ${dependency}`),
    )

    expect(edges).toEqual([])
  })

  it('discovers the workspace manifests', () => {
    expect(workspace.length).toBeGreaterThanOrEqual(3)
    expect(appNames.size).toBeGreaterThanOrEqual(2)
  })
})
