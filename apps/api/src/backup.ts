import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { SelectResponseSchema } from '@repo/core'
import type { Db } from './db/client'
import { exportAll, importAll } from './db/repo'

const MAX_IMPORT_BYTES = 32 * 1024 * 1024

const ThreadStatusSchema = z.enum(['regular', 'archived'])

const ExportedMessageSchema = z
  .object({
    messageId: z.string().min(1),
    parentId: z.string().nullable(),
    content: z.record(z.string(), z.unknown()),
    createdAt: z.number().int().nonnegative(),
    deletedAt: z.number().int().nonnegative().nullable().optional(),
  })
  .strict()

const ExportedRunSchema = z
  .object({
    id: z.string().min(1),
    query: z.string(),
    provider: z.string(),
    strategy: z.string(),
    topK: z.number().int().positive(),
    candidates: z.number().int().nonnegative(),
    selected: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
    durationMs: z.number().int().nonnegative(),
    response: SelectResponseSchema,
    createdAt: z.number().int().nonnegative(),
  })
  .strict()

const ExportedThreadSchema = z
  .object({
    id: z.string().min(1).max(200),
    title: z.string().nullable().optional(),
    status: ThreadStatusSchema,
    custom: z.record(z.string(), z.unknown()).nullable().optional(),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
    messages: z.array(ExportedMessageSchema),
    runs: z.array(ExportedRunSchema),
  })
  .strict()

const ExportBundleSchema = z
  .object({
    version: z.literal(1),
    exportedAt: z.string(),
    threads: z.array(ExportedThreadSchema),
  })
  .strict()

export function createBackupRoutes({ db }: { db: Db }): Hono {
  const app = new Hono()

  app.get('/export', async (c) => {
    const bundle = await exportAll(db)
    c.header(
      'content-disposition',
      `attachment; filename="sentence-selection-${bundle.exportedAt.slice(0, 10)}.json"`,
    )
    return c.json(bundle)
  })

  app.use(
    '/import',
    bodyLimit({
      maxSize: MAX_IMPORT_BYTES,
      onError: (_c) =>
        Response.json(
          { error: 'payload_too_large', maxBytes: MAX_IMPORT_BYTES },
          { status: 413 },
        ),
    }),
  )

  app.post('/import', async (c) => {
    const body: unknown = await c.req.json().catch(() => null)
    const parsed = ExportBundleSchema.safeParse(body)
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_backup',
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        400,
      )
    }

    const summary = await importAll(db, parsed.data)
    return c.json({ ok: true, ...summary })
  })

  return app
}
