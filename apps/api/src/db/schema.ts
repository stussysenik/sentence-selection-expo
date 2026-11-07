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
