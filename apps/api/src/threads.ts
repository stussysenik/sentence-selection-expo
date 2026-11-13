import { Hono } from 'hono'
import { z } from 'zod'
import type { Db } from './db/client'
import {
  appendMessage,
  archiveThread,
  deleteMessage,
  ensureThread,
  getRun,
  getThread,
  listRuns,
  listThreads,
  loadMessages,
  updateThread,
} from './db/repo'

const ThreadStatusSchema = z.enum(['regular', 'archived'])

const CreateThreadSchema = z
  .object({
    id: z.string().trim().min(1).max(200),
    title: z.string().trim().min(1).max(200).optional(),
    custom: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

const UpdateThreadSchema = z
  .object({
    title: z.string().trim().min(1).max(200).nullable().optional(),
    custom: z.record(z.string(), z.unknown()).nullable().optional(),
    status: ThreadStatusSchema.optional(),
  })
  .strict()

const MessageSchema = z
  .object({
    message: z.record(z.string(), z.unknown()),
    parentId: z.string().nullable(),
    runConfig: z.unknown().optional(),
  })
  .strict()

function badRequest(message: string): Response {
  return Response.json({ error: 'invalid_request', message }, { status: 400 })
}

export function createThreadRoutes({ db }: { db: Db }): Hono {
  const app = new Hono()

  app.get('/threads', async (c) => {
    const includeArchived = c.req.query('includeArchived') === '1'
    return c.json({ threads: await listThreads(db, { includeArchived }) })
  })

  app.post('/threads', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    const parsed = CreateThreadSchema.safeParse(body)
    if (!parsed.success) return badRequest('Thread payload is invalid.')

    await ensureThread(db, parsed.data.id)
    const thread = await updateThread(db, parsed.data.id, {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.custom !== undefined ? { custom: parsed.data.custom } : {}),
    })
    return c.json(thread, 201)
  })

  app.get('/threads/:id', async (c) => {
    const thread = await getThread(db, c.req.param('id'))
    if (!thread) return c.json({ error: 'not_found' }, 404)
    if (thread.status === 'archived' && c.req.query('includeArchived') !== '1') {
      return c.json({ error: 'not_found' }, 404)
    }
    return c.json(thread)
  })

  app.patch('/threads/:id', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    const parsed = UpdateThreadSchema.safeParse(body)
    if (!parsed.success) return badRequest('Thread patch is invalid.')

    const thread = await updateThread(db, c.req.param('id'), parsed.data)
    if (!thread) return c.json({ error: 'not_found' }, 404)
    return c.json(thread)
  })

  app.delete('/threads/:id', async (c) => {
    const thread = await archiveThread(db, c.req.param('id'))
    if (!thread) return c.json({ error: 'not_found' }, 404)
    return c.json({ ok: true, thread })
  })

  app.get('/threads/:id/messages', async (c) => {
    const thread = await getThread(db, c.req.param('id'))
    if (!thread) return c.json({ error: 'not_found' }, 404)
    return c.json(
      await loadMessages(db, c.req.param('id'), {
        includeDeleted: c.req.query('includeDeleted') === '1',
      }),
    )
  })

  app.post('/threads/:id/messages', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    const parsed = MessageSchema.safeParse(body)
    if (!parsed.success) return badRequest('Message payload is invalid.')

    await appendMessage(db, c.req.param('id'), parsed.data)
    return c.json({ ok: true }, 201)
  })

  app.delete('/threads/:id/messages/:messageId', async (c) => {
    await deleteMessage(db, c.req.param('id'), c.req.param('messageId'))
    return c.json({ ok: true })
  })

  app.get('/runs/:id', async (c) => {
    const run = await getRun(db, c.req.param('id'))
    if (!run) return c.json({ error: 'not_found' }, 404)
    return c.json(run)
  })

  app.get('/threads/:id/runs', async (c) => {
    const thread = await getThread(db, c.req.param('id'))
    if (!thread) return c.json({ error: 'not_found' }, 404)
    return c.json({ runs: await listRuns(db, c.req.param('id')) })
  })

  return app
}
