import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import UnoCSS from '@unocss/postcss'
import postcss from 'postcss'

const source = new URL('../app/uno-source.css', import.meta.url)
const target = new URL('../app/uno.generated.css', import.meta.url)
const config = fileURLToPath(new URL('../uno.config.ts', import.meta.url))

const result = await postcss([UnoCSS({ configFile: config })]).process(
  readFileSync(source, 'utf8'),
  { from: fileURLToPath(source) },
)

writeFileSync(target, result.css)
console.log(`wrote ${fileURLToPath(target)}`)
