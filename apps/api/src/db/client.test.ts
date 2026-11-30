import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { loadConfig } from '../config'
import { createDb, migrateDb } from './client'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('createDb', () => {
  test('creates the parent directory of a local database file', async () => {
    const root = mkdtempSync(join(tmpdir(), 'sentence-selection-db-'))
    roots.push(root)
    const file = join(root, 'nested', 'sentence-selection.db')

    const config = loadConfig({ TURSO_DATABASE_URL: `file:${file}` })
    const database = createDb(config)
    await migrateDb(database)
    await database.client.close()

    expect(existsSync(dirname(file))).toBe(true)
    expect(existsSync(file)).toBe(true)
  })
})
