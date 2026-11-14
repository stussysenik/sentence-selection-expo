import { transformFileSync } from '@babel/core'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Guards the Babel pipeline: a compile-time styling plugin must not consume
// component props it does not own. The carbon icons shipped invisible because
// `size`/`color` were folded into a `style` prop, leaving `stroke` undefined.
function compileMasthead(): string {
  // The styling plugin resolves its config from process.cwd(), the way Metro
  // runs it (inside apps/app).
  const previous = process.cwd()
  process.chdir(appRoot)
  try {
    const result = transformFileSync(
      path.join(appRoot, 'components/masthead.tsx'),
      {
        configFile: path.join(appRoot, 'babel.config.js'),
        cwd: appRoot,
        caller: {
          name: 'metro',
          supportsStaticESM: false,
        },
      },
    )
    if (!result?.code) throw new Error('babel produced no output')
    return result.code
  } finally {
    process.chdir(previous)
  }
}

describe('Babel pipeline', () => {
  it('keeps Icon props as props, not styles', () => {
    const code = compileMasthead()

    expect(code).not.toMatch(/style:\[?app_components_masthead_tsx/)
    expect(code).toMatch(/_icon\.Icon,\{[^}]*color:_tokens\.colors\.textPrimary/)
    expect(code).toMatch(/_icon\.Icon,\{[^}]*size:20/)
  })
})
