import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { z } from 'zod'
import { SelectResponseSchema, type SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'
import { newRequestId, requestJson, RETRY_POLICY, type RetryInfo } from './http'
import {
  SourceBlocksResponseSchema,
  type SourceBlocksResponse,
} from './source-blocks'

function defaultBaseUrl(): string {
  if (Platform.OS === 'web') return 'http://localhost:8787'
  const host =
    Constants.expoConfig?.hostUri?.split(':')[0] ??
    (
      Constants as { expoGoConfig?: { debuggerHost?: string } }
    ).expoGoConfig?.debuggerHost?.split(':')[0]
  return `http://${host ?? 'localhost'}:8787`
}

const configured = process.env.EXPO_PUBLIC_API_URL?.trim()

export const API_URL = (
  configured && configured.length > 0 ? configured : defaultBaseUrl()
).replace(/\/+$/, '')

export type SelectOptions = {
  readonly query: string
  readonly strategy: StrategyName
  readonly topK: number
  readonly threadId?: string
  readonly requestId?: string
  readonly signal: AbortSignal
  readonly onAttempt?: (attempt: number, maxAttempts: number) => void
  readonly onRetry?: (info: RetryInfo) => void
}

const ThreadStatusSchema = z.enum(['regular', 'archived'])

export const ThreadMetadataSchema = z.object({
  remoteId: z.string(),
  title: z.string().optional(),
  status: ThreadStatusSchema,
  custom: z.record(z.string(), z.unknown()).optional(),
  lastMessageAt: z.string().optional(),
})

export type ThreadStatus = z.infer<typeof ThreadStatusSchema>
export type ThreadMetadata = z.infer<typeof ThreadMetadataSchema>

export type ThreadPatch = {
  readonly title?: string | null
  readonly custom?: Record<string, unknown> | null
  readonly status?: ThreadStatus
}

const StoredMessageSchema = z.object({
  message: z.record(z.string(), z.unknown()),
  parentId: z.string().nullable(),
  runConfig: z.unknown().optional(),
})

export type StoredMessage = z.infer<typeof StoredMessageSchema>

const MessagesSchema = z.object({
  headId: z.string().nullable(),
  messages: z.array(StoredMessageSchema),
})

const ListThreadsSchema = z.object({ threads: z.array(ThreadMetadataSchema) })

function parse<T>(schema: z.ZodType<T>, body: unknown, label: string): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new Error(`${label} response shape is invalid.`)
  return parsed.data
}

function jsonInit(method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  return {
    method,
    ...(body !== undefined ? { body } : {}),
  } as const
}

export async function select(options: SelectOptions): Promise<SelectResponse> {
  const requestId = options.requestId ?? newRequestId()
  const body = await requestJson<unknown>(API_URL, '/api/select', {
    method: 'POST',
    body: {
      query: options.query,
      strategy: options.strategy,
      topK: options.topK,
      requestId,
      ...(options.threadId ? { threadId: options.threadId } : {}),
    },
    signal: options.signal,
    timeoutMs: RETRY_POLICY.budgetMs,
    retries: RETRY_POLICY.maxAttempts - 1,
    budgetMs: RETRY_POLICY.budgetMs,
    ...(options.onAttempt ? { onAttempt: options.onAttempt } : {}),
    ...(options.onRetry ? { onRetry: options.onRetry } : {}),
  })
  return parse(SelectResponseSchema, body, 'Selection')
}

export async function listThreads(): Promise<ThreadMetadata[]> {
  const body = await requestJson<unknown>(API_URL, '/api/threads', {
    timeoutMs: 15_000,
    retries: 2,
  })
  return parse(ListThreadsSchema, body, 'Thread list').threads
}

export async function createThread(input: {
  id: string
  title?: string
  custom?: Record<string, unknown>
}): Promise<ThreadMetadata> {
  const body = await requestJson<unknown>(
    API_URL,
    '/api/threads',
    jsonInit('POST', input),
  )
  return parse(ThreadMetadataSchema, body, 'Thread')
}

export async function getThread(id: string): Promise<ThreadMetadata> {
  const body = await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}`,
    { timeoutMs: 15_000, retries: 2 },
  )
  return parse(ThreadMetadataSchema, body, 'Thread')
}

export async function updateThread(
  id: string,
  patch: ThreadPatch,
): Promise<ThreadMetadata> {
  const body = await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}`,
    jsonInit('PATCH', patch),
  )
  return parse(ThreadMetadataSchema, body, 'Thread')
}

export async function deleteThread(id: string): Promise<void> {
  await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}`,
    jsonInit('DELETE'),
  )
}

export async function loadMessages(id: string): Promise<{
  headId: string | null
  messages: StoredMessage[]
}> {
  const body = await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}/messages`,
    { timeoutMs: 15_000, retries: 2 },
  )
  return parse(MessagesSchema, body, 'Messages')
}

export async function appendMessage(
  id: string,
  item: StoredMessage,
): Promise<void> {
  await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}/messages`,
    jsonInit('POST', item),
  )
}

export async function getRun(id: string): Promise<SelectResponse> {
  const body = await requestJson<unknown>(
    API_URL,
    `/api/runs/${encodeURIComponent(id)}`,
    { timeoutMs: 15_000, retries: 2 },
  )
  return parse(SelectResponseSchema, body, 'Run')
}

// In-memory per session, keyed by sourceId; the server ETag (sha256 of
// id:raw) revalidates on every call — fresh hits answer 304 and reuse the
// cached object. On transport failure the error propagates: stale blocks
// are never served silently (offline source reads are the math-engine
// change, not this one).
type BlocksCacheEntry = { etag: string | null; body: SourceBlocksResponse }
const blocksCache = new Map<string, BlocksCacheEntry>()

export function __resetSourceBlocksCacheForTests(): void {
  blocksCache.clear()
}

export async function getSourceBlocks(id: string): Promise<SourceBlocksResponse> {
  const cached = blocksCache.get(id)
  let serverEtag: string | null | undefined
  let notModified = false
  const body = await requestJson<unknown>(
    API_URL,
    `/api/sources/${encodeURIComponent(id)}/blocks`,
    {
      timeoutMs: 15_000,
      retries: 2,
      ...(cached?.etag ? { headers: { 'if-none-match': cached.etag } } : {}),
      ...(cached
        ? {
            onNotModified: () => {
              notModified = true
              return cached.body
            },
          }
        : {}),
      onResponseHeaders: (headers) => {
        serverEtag = headers.etag ?? null
      },
    },
  )
  // a 304 carries no body — the cached object is already validated; re-parsing
  // would mint a fresh object and defeat the revalidation contract
  if (notModified && cached) return cached.body
  const parsed = parse(SourceBlocksResponseSchema, body, 'Source blocks')
  blocksCache.set(id, { etag: serverEtag ?? cached?.etag ?? null, body: parsed })
  return parsed
}

export async function deleteMessage(id: string, messageId: string): Promise<void> {
  await requestJson<unknown>(
    API_URL,
    `/api/threads/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`,
    jsonInit('DELETE'),
  )
}

const HealthSchema = z.object({
  ok: z.boolean(),
  storage: z.string().optional(),
  database: z.string().optional(),
})

export async function health(): Promise<z.infer<typeof HealthSchema>> {
  const body = await requestJson<unknown>(API_URL, '/health', {
    timeoutMs: 15_000,
    retries: 0,
  })
  return parse(HealthSchema, body, 'Health')
}
