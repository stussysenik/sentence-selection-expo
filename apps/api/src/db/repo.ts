import { and, desc, eq, isNull, ne } from 'drizzle-orm'
import type { SelectResponse } from '@repo/core'
import type { Db } from './client'
import { messages, runs, threads } from './schema'

export type ThreadStatus = 'regular' | 'archived'

export type ThreadRecord = {
  remoteId: string
  title?: string
  status: ThreadStatus
  custom?: Record<string, unknown>
  lastMessageAt?: Date
}

export type MessageRecord = {
  message: Record<string, unknown>
  parentId: string | null
  runConfig?: unknown
}

export type ExportedMessage = {
  messageId: string
  parentId: string | null
  content: Record<string, unknown>
  createdAt: number
  deletedAt?: number | null
}

export type ExportedRun = {
  id: string
  query: string
  provider: string
  strategy: string
  topK: number
  candidates: number
  selected: number
  rejected: number
  durationMs: number
  response: SelectResponse
  createdAt: number
}

export type ExportedThread = {
  id: string
  title?: string | null
  status: ThreadStatus
  custom?: Record<string, unknown> | null
  createdAt: number
  updatedAt: number
  messages: ExportedMessage[]
  runs: ExportedRun[]
}

export type ExportBundle = {
  version: 1
  exportedAt: string
  threads: ExportedThread[]
}

export type ImportSummary = {
  threads: number
  messages: number
  runs: number
}

const TITLE_LIMIT = 80

function parseCustom(raw: string | null): Record<string, unknown> | undefined {
  if (!raw) return undefined
  try {
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

function toThreadRecord(row: typeof threads.$inferSelect): ThreadRecord {
  return {
    remoteId: row.id,
    ...(row.title ? { title: row.title } : {}),
    status: row.status === 'archived' ? 'archived' : 'regular',
    ...(row.custom ? { custom: parseCustom(row.custom) } : {}),
    lastMessageAt: new Date(row.updatedAt),
  }
}

export async function listThreads(
  db: Db,
  options: { includeArchived?: boolean } = {},
): Promise<ThreadRecord[]> {
  const query = db.select().from(threads).$dynamic()
  const rows = await (options.includeArchived
    ? query
    : query.where(ne(threads.status, 'archived'))
  ).orderBy(desc(threads.updatedAt))
  return rows.map(toThreadRecord)
}

export async function getThread(
  db: Db,
  id: string,
): Promise<ThreadRecord | undefined> {
  const [row] = await db.select().from(threads).where(eq(threads.id, id))
  return row ? toThreadRecord(row) : undefined
}

export async function ensureThread(
  db: Db,
  id: string,
  now = Date.now(),
): Promise<ThreadRecord> {
  await db
    .insert(threads)
    .values({ id, createdAt: now, updatedAt: now })
    .onConflictDoNothing()
  return (await getThread(db, id))!
}

export type ThreadPatch = {
  title?: string | null
  custom?: Record<string, unknown> | null
  status?: ThreadStatus
}

export async function updateThread(
  db: Db,
  id: string,
  patch: ThreadPatch,
  now = Date.now(),
): Promise<ThreadRecord | undefined> {
  const set: Partial<typeof threads.$inferInsert> = { updatedAt: now }
  if (patch.title !== undefined) set.title = patch.title
  if (patch.custom !== undefined) {
    set.custom = patch.custom === null ? null : JSON.stringify(patch.custom)
  }
  if (patch.status !== undefined) set.status = patch.status
  await db.update(threads).set(set).where(eq(threads.id, id))
  return getThread(db, id)
}

export async function archiveThread(
  db: Db,
  id: string,
  now = Date.now(),
): Promise<ThreadRecord | undefined> {
  await db
    .update(threads)
    .set({ status: 'archived', updatedAt: now })
    .where(eq(threads.id, id))
  return getThread(db, id)
}

export async function saveRun(
  db: Db,
  threadId: string,
  response: SelectResponse,
  now = Date.now(),
): Promise<void> {
  const thread = await ensureThread(db, threadId, now)
  const title = response.query.trim().slice(0, TITLE_LIMIT)

  await db
    .insert(runs)
    .values({
      id: response.requestId,
      threadId,
      query: response.query,
      provider: response.meta.provider,
      strategy: response.meta.strategy,
      topK: response.meta.topK,
      candidates: response.meta.candidates,
      selected: response.meta.selected,
      rejected: response.meta.rejected,
      durationMs: response.meta.durationMs,
      response: JSON.stringify(response),
      createdAt: now,
    })
    .onConflictDoNothing()

  await db
    .update(threads)
    .set({
      updatedAt: now,
      ...(thread.title ? {} : { title }),
    })
    .where(eq(threads.id, threadId))
}

export async function getRun(
  db: Db,
  id: string,
): Promise<SelectResponse | undefined> {
  const [row] = await db
    .select({ response: runs.response })
    .from(runs)
    .where(eq(runs.id, id))
  return row ? (JSON.parse(row.response) as SelectResponse) : undefined
}

export async function findSourceInRecentRuns(
  db: Db,
  sourceId: string,
  limit = 200,
): Promise<import('@repo/core').Source | undefined> {
  const rows = await db
    .select({ response: runs.response })
    .from(runs)
    .orderBy(desc(runs.createdAt))
    .limit(limit)
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.response) as SelectResponse
      const source = parsed.sources?.find((candidate) => candidate.id === sourceId)
      if (source) return source
    } catch {
      // corrupt row — keep scanning; the reader route must not go down
    }
  }
  return undefined
}

export async function listRuns(
  db: Db,
  threadId: string,
): Promise<SelectResponse[]> {
  const rows = await db
    .select({ response: runs.response })
    .from(runs)
    .where(eq(runs.threadId, threadId))
    .orderBy(runs.createdAt)
  return rows.map((row) => JSON.parse(row.response) as SelectResponse)
}

export async function appendMessage(
  db: Db,
  threadId: string,
  item: MessageRecord,
  now = Date.now(),
): Promise<void> {
  const messageId = item.message.id
  if (typeof messageId !== 'string' || messageId.length === 0) {
    throw new Error('Persisted messages require a string id')
  }

  await ensureThread(db, threadId, now)
  await db
    .insert(messages)
    .values({
      threadId,
      messageId,
      parentId: item.parentId,
      content: JSON.stringify({
        message: item.message,
        ...(item.runConfig !== undefined ? { runConfig: item.runConfig } : {}),
      }),
      createdAt: now,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: [messages.threadId, messages.messageId],
      set: {
        parentId: item.parentId,
        content: JSON.stringify({
          message: item.message,
          ...(item.runConfig !== undefined ? { runConfig: item.runConfig } : {}),
        }),
        createdAt: now,
        deletedAt: null,
      },
    })

  await db.update(threads).set({ updatedAt: now }).where(eq(threads.id, threadId))
}

export async function loadMessages(
  db: Db,
  threadId: string,
  options: { includeDeleted?: boolean } = {},
): Promise<{ headId: string | null; messages: MessageRecord[] }> {
  const filter = options.includeDeleted
    ? eq(messages.threadId, threadId)
    : and(eq(messages.threadId, threadId), isNull(messages.deletedAt))
  const rows = await db.select().from(messages).where(filter).orderBy(messages.seq)

  const items = rows.map((row): MessageRecord => {
    const parsed = JSON.parse(row.content) as {
      message: Record<string, unknown>
      runConfig?: unknown
    }
    return {
      message: parsed.message,
      parentId: row.parentId,
      ...(parsed.runConfig !== undefined ? { runConfig: parsed.runConfig } : {}),
    }
  })

  return {
    headId: rows.at(-1)?.messageId ?? null,
    messages: items,
  }
}

export async function deleteMessage(
  db: Db,
  threadId: string,
  messageId: string,
  now = Date.now(),
): Promise<void> {
  await db
    .update(messages)
    .set({ deletedAt: now })
    .where(and(eq(messages.threadId, threadId), eq(messages.messageId, messageId)))
}

function parseMessageContent(raw: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(raw)
  return parsed && typeof parsed === 'object'
    ? (parsed as Record<string, unknown>)
    : { message: {} }
}

export async function exportAll(db: Db, now = Date.now()): Promise<ExportBundle> {
  const [threadRows, messageRows, runRows] = await Promise.all([
    db.select().from(threads).orderBy(threads.createdAt),
    db.select().from(messages).orderBy(messages.seq),
    db.select().from(runs).orderBy(runs.createdAt),
  ])

  const messageGroups = new Map<string, ExportedMessage[]>()
  for (const row of messageRows) {
    const group = messageGroups.get(row.threadId) ?? []
    group.push({
      messageId: row.messageId,
      parentId: row.parentId,
      content: parseMessageContent(row.content),
      createdAt: row.createdAt,
      ...(row.deletedAt !== null ? { deletedAt: row.deletedAt } : {}),
    })
    messageGroups.set(row.threadId, group)
  }

  const runGroups = new Map<string, ExportedRun[]>()
  for (const row of runRows) {
    const group = runGroups.get(row.threadId) ?? []
    group.push({
      id: row.id,
      query: row.query,
      provider: row.provider,
      strategy: row.strategy,
      topK: row.topK,
      candidates: row.candidates,
      selected: row.selected,
      rejected: row.rejected,
      durationMs: row.durationMs,
      response: JSON.parse(row.response) as SelectResponse,
      createdAt: row.createdAt,
    })
    runGroups.set(row.threadId, group)
  }

  return {
    version: 1,
    exportedAt: new Date(now).toISOString(),
    threads: threadRows.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status === 'archived' ? 'archived' : 'regular',
      custom: row.custom ? (parseCustom(row.custom) ?? null) : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      messages: messageGroups.get(row.id) ?? [],
      runs: runGroups.get(row.id) ?? [],
    })),
  }
}

export async function importAll(
  db: Db,
  bundle: ExportBundle,
): Promise<ImportSummary> {
  let messageCount = 0
  let runCount = 0

  for (const thread of bundle.threads) {
    await db
      .insert(threads)
      .values({
        id: thread.id,
        title: thread.title ?? null,
        status: thread.status,
        custom: thread.custom ? JSON.stringify(thread.custom) : null,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
      })
      .onConflictDoUpdate({
        target: threads.id,
        set: {
          title: thread.title ?? null,
          status: thread.status,
          custom: thread.custom ? JSON.stringify(thread.custom) : null,
          createdAt: thread.createdAt,
          updatedAt: thread.updatedAt,
        },
      })

    for (const item of thread.messages) {
      await db
        .insert(messages)
        .values({
          threadId: thread.id,
          messageId: item.messageId,
          parentId: item.parentId,
          content: JSON.stringify(item.content),
          createdAt: item.createdAt,
          deletedAt: item.deletedAt ?? null,
        })
        .onConflictDoUpdate({
          target: [messages.threadId, messages.messageId],
          set: {
            parentId: item.parentId,
            content: JSON.stringify(item.content),
            createdAt: item.createdAt,
            deletedAt: item.deletedAt ?? null,
          },
        })
      messageCount += 1
    }

    for (const item of thread.runs) {
      await db
        .insert(runs)
        .values({
          id: item.id,
          threadId: thread.id,
          query: item.query,
          provider: item.provider,
          strategy: item.strategy,
          topK: item.topK,
          candidates: item.candidates,
          selected: item.selected,
          rejected: item.rejected,
          durationMs: item.durationMs,
          response: JSON.stringify(item.response),
          createdAt: item.createdAt,
        })
        .onConflictDoUpdate({
          target: runs.id,
          set: {
            threadId: thread.id,
            query: item.query,
            provider: item.provider,
            strategy: item.strategy,
            topK: item.topK,
            candidates: item.candidates,
            selected: item.selected,
            rejected: item.rejected,
            durationMs: item.durationMs,
            response: JSON.stringify(item.response),
            createdAt: item.createdAt,
          },
        })
      runCount += 1
    }
  }

  return {
    threads: bundle.threads.length,
    messages: messageCount,
    runs: runCount,
  }
}
