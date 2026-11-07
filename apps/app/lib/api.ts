import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { SelectResponseSchema, type SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'

function defaultBaseUrl(): string {
  if (Platform.OS === 'web') return 'http://localhost:8787'
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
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
  readonly signal: AbortSignal
}

async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  if (body && typeof body === 'object') {
    const error = (body as { error?: unknown }).error
    if (typeof error === 'string') return error
  }
  return `Request failed (${response.status}).`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, init)
  } catch {
    throw new Error('API unavailable.')
  }
  if (!response.ok) throw new Error(await errorMessage(response))
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export async function select(options: SelectOptions): Promise<SelectResponse> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/api/select`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: options.query,
        strategy: options.strategy,
        topK: options.topK,
        ...(options.threadId ? { threadId: options.threadId } : {}),
      }),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new Error('API unavailable.')
  }

  if (!response.ok) throw new Error(await errorMessage(response))

  const body: unknown = await response.json()
  const parsed = SelectResponseSchema.safeParse(body)
  if (!parsed.success) throw new Error('Response shape is invalid.')
  return parsed.data
}

export type ThreadStatus = 'regular' | 'archived'

export type ThreadMetadata = {
  readonly remoteId: string
  readonly title?: string
  readonly status: ThreadStatus
  readonly custom?: Record<string, unknown>
  readonly lastMessageAt?: string
}

export type ThreadPatch = {
  readonly title?: string | null
  readonly custom?: Record<string, unknown> | null
  readonly status?: ThreadStatus
}

export type StoredMessage = {
  readonly message: Record<string, unknown>
  readonly parentId: string | null
  readonly runConfig?: unknown
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export async function listThreads(): Promise<ThreadMetadata[]> {
  const body = await request<{ threads: ThreadMetadata[] }>('/api/threads')
  return body.threads
}

export async function createThread(input: {
  id: string
  title?: string
  custom?: Record<string, unknown>
}): Promise<ThreadMetadata> {
  return request<ThreadMetadata>('/api/threads', jsonInit('POST', input))
}

export async function getThread(id: string): Promise<ThreadMetadata> {
  return request<ThreadMetadata>(`/api/threads/${encodeURIComponent(id)}`)
}

export async function updateThread(
  id: string,
  patch: ThreadPatch,
): Promise<ThreadMetadata> {
  return request<ThreadMetadata>(
    `/api/threads/${encodeURIComponent(id)}`,
    jsonInit('PATCH', patch),
  )
}

export async function deleteThread(id: string): Promise<void> {
  await request<{ ok: true }>(`/api/threads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function loadMessages(id: string): Promise<{
  headId: string | null
  messages: StoredMessage[]
}> {
  return request<{ headId: string | null; messages: StoredMessage[] }>(
    `/api/threads/${encodeURIComponent(id)}/messages`,
  )
}

export async function appendMessage(
  id: string,
  item: StoredMessage,
): Promise<void> {
  await request<{ ok: true }>(
    `/api/threads/${encodeURIComponent(id)}/messages`,
    jsonInit('POST', item),
  )
}

export async function getRun(id: string): Promise<SelectResponse> {
  const body: unknown = await request<unknown>(
    `/api/runs/${encodeURIComponent(id)}`,
  )
  const parsed = SelectResponseSchema.safeParse(body)
  if (!parsed.success) throw new Error('Response shape is invalid.')
  return parsed.data
}

export async function deleteMessage(id: string, messageId: string): Promise<void> {
  await request<{ ok: true }>(
    `/api/threads/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`,
    { method: 'DELETE' },
  )
}
