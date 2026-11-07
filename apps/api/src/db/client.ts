import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import type { Config } from '../config'
import * as schema from './schema'

export type Db = LibSQLDatabase<typeof schema>

export type Database = {
  client: Client
  db: Db
  url: string
}

function localFile(url: string): string | null {
  if (!url.startsWith('file:')) return null
  const path = url.slice('file:'.length)
  return path === ':memory:' ? null : path
}

export function createDb(config: Config): Database {
  const url = config.TURSO_DATABASE_URL ?? `file:${config.DB_FILE}`
  const client = createClient({
    url,
    authToken: config.TURSO_AUTH_TOKEN,
  })
  return { client, db: drizzle(client, { schema }), url }
}

export async function migrateDb(database: Database): Promise<void> {
  const file = localFile(database.url)
  if (file) await mkdir(dirname(file), { recursive: true })
  await database.client.execute('PRAGMA foreign_keys = ON')
  await migrate(database.db, {
    migrationsFolder: new URL('../../drizzle', import.meta.url).pathname,
  })
}
