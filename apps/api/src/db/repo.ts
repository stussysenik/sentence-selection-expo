import { and, desc, eq } from 'drizzle-orm'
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

export async function listThreads(db: Db): Promise<ThreadRecord[]> {
  const rows = await db.select().from(threads).orderBy(desc(threads.updatedAt))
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

export async function deleteThread(db: Db, id: string): Promise<void> {
  await db.delete(messages).where(eq(messages.threadId, id))
  await db.delete(runs).where(eq(runs.threadId, id))
  await db.delete(threads).where(eq(threads.id, id))
}

export async function saveRun(
  db: Db,
  threadId: string,
  response: SelectResponse,
  now = Date.now(),
): Promise<void> {
  const thread = await ensureThread(db, threadId, now)
  const title = response.query.trim().slice(0, TITLE_LIMIT)

  await db.insert(runs).values({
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
      },
    })

  await db.update(threads).set({ updatedAt: now }).where(eq(threads.id, threadId))
}

export async function loadMessages(
  db: Db,
  threadId: string,
): Promise<{ headId: string | null; messages: MessageRecord[] }> {
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(messages.seq)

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
): Promise<void> {
  await db
    .delete(messages)
    .where(and(eq(messages.threadId, threadId), eq(messages.messageId, messageId)))
}
