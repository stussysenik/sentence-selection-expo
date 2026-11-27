import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const threads = sqliteTable('threads', {
  id: text('id').primaryKey(),
  title: text('title'),
  status: text('status').notNull().default('regular'),
  custom: text('custom'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const messages = sqliteTable(
  'messages',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    threadId: text('thread_id')
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    messageId: text('message_id').notNull(),
    parentId: text('parent_id'),
    content: text('content').notNull(),
    createdAt: integer('created_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (table) => [
    uniqueIndex('messages_thread_message_idx').on(table.threadId, table.messageId),
  ],
)

export const runs = sqliteTable(
  'runs',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => threads.id, { onDelete: 'cascade' }),
    query: text('query').notNull(),
    provider: text('provider').notNull(),
    strategy: text('strategy').notNull(),
    topK: integer('top_k').notNull(),
    candidates: integer('candidates').notNull(),
    selected: integer('selected').notNull(),
    rejected: integer('rejected').notNull(),
    durationMs: integer('duration_ms').notNull(),
    response: text('response').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('runs_thread_idx').on(table.threadId, table.createdAt)],
)

/** Tenant-owned evidence. Tables are additive; old runs are untouched. */
export const evidenceSources = sqliteTable(
  'evidence_sources',
  {
    key: text('key').primaryKey(),
    tenantId: text('tenant_id').notNull(),
    sourceId: text('source_id').notNull(),
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    text: text('text').notNull(),
    contentHash: text('content_hash').notNull(),
    parserVersion: text('parser_version').notNull(),
    capturedAt: text('captured_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('evidence_source_tenant_idx').on(table.tenantId, table.sourceId),
    index('evidence_source_created_idx').on(table.tenantId, table.createdAt),
  ],
)

export const evidenceUnits = sqliteTable(
  'evidence_units',
  {
    id: text('id').primaryKey(),
    unitId: text('unit_id').notNull(),
    tenantId: text('tenant_id').notNull(),
    sourceId: text('source_id').notNull(),
    text: text('text').notNull(),
    pointer: text('pointer').notNull(),
    version: text('version').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('evidence_unit_tenant_idx').on(table.tenantId, table.sourceId),
    index('evidence_unit_lookup_idx').on(table.tenantId, table.unitId),
  ],
)

export const decisionTraces = sqliteTable(
  'decision_traces',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id').notNull(),
    label: text('label').notNull(),
    manifest: text('manifest').notNull(),
    events: text('events').notNull(),
    traceHash: text('trace_hash').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('decision_trace_tenant_idx').on(table.tenantId, table.createdAt),
  ],
)
