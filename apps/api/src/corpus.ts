import { readdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Source } from '@repo/core'

export function defaultCorpusDir(): string {
  return fileURLToPath(new URL('./corpus/', import.meta.url))
}

export function parseSource(raw: string, filePath: string): Source | null {
  const text = raw.replace(/\r\n?/g, '\n')
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
  if (!match) return null

  const meta = new Map<string, string>()
  for (const line of match[1]?.split('\n') ?? []) {
    const colon = line.indexOf(':')
    if (colon < 0) continue
    meta.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim())
  }

  const url = meta.get('url')
  if (!url) return null

  const file = filePath.split('/').pop() ?? 'source'
  const id = file.replace(/\.txt$/i, '')
  return {
    id,
    url,
    title: meta.get('title') ?? id,
    text: (match[2] ?? '').trim(),
  }
}

export async function loadCorpus(dir = defaultCorpusDir()): Promise<Source[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const sources: Source[] = []

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isFile() || extname(entry.name).toLowerCase() !== '.txt') continue
    const raw = await readFile(join(dir, entry.name), 'utf8')
    const source = parseSource(raw, entry.name)
    if (!source) {
      console.warn('[corpus] skipped file without url frontmatter', entry.name)
      continue
    }
    sources.push(source)
  }

  if (sources.length === 0) throw new Error(`No sources found in ${dir}`)
  return sources
}
