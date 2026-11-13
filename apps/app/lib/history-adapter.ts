import type {
  ExportedMessageRepository,
  ExportedMessageRepositoryItem,
  RunConfig,
  ThreadHistoryAdapter,
  ThreadMessage,
} from '@assistant-ui/core'
import { appendMessage, deleteMessage, loadMessages } from './api'

function reviveMessage(message: Record<string, unknown>): ThreadMessage {
  const createdAt = message.createdAt
  return {
    ...message,
    createdAt: typeof createdAt === 'string' ? new Date(createdAt) : createdAt,
  } as unknown as ThreadMessage
}

function toStored(item: ExportedMessageRepositoryItem) {
  return {
    message: item.message as unknown as Record<string, unknown>,
    parentId: item.parentId,
    ...(item.runConfig !== undefined ? { runConfig: item.runConfig } : {}),
  }
}

const localHistory = new Map<
  string,
  {
    headId: string | null
    messages: ExportedMessageRepositoryItem[]
  }
>()

export class HistoryLoadError extends Error {
  readonly code = 'HISTORY_UNAVAILABLE'

  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'HistoryLoadError'
    this.cause = cause
  }
}

type StoredItem = {
  message: Record<string, unknown>
  parentId: string | null
  runConfig?: unknown
}

function toItem(item: StoredItem): ExportedMessageRepositoryItem {
  return {
    parentId: item.parentId,
    message: reviveMessage(item.message),
    ...(item.runConfig !== undefined
      ? { runConfig: item.runConfig as RunConfig }
      : {}),
  }
}

function messageOrder(
  remote: ExportedMessageRepositoryItem[],
  local: ExportedMessageRepositoryItem[],
): ExportedMessageRepositoryItem[] {
  const localById = new Map(local.map((item) => [item.message.id, item]))
  const merged = remote.map((item) => localById.get(item.message.id) ?? item)
  const remoteIds = new Set(remote.map((item) => item.message.id))
  for (const item of local) {
    if (!remoteIds.has(item.message.id)) merged.push(item)
  }
  return merged
}

function withOrphansReRooted(
  messages: ExportedMessageRepositoryItem[],
): ExportedMessageRepositoryItem[] {
  const ids = new Set(messages.map((item) => item.message.id))
  return messages.map((item) =>
    item.parentId !== null && !ids.has(item.parentId)
      ? { ...item, parentId: null }
      : item,
  )
}

export function createApiHistoryAdapter(threadId: string): ThreadHistoryAdapter {
  return {
    scopeId: threadId,
    async load(): Promise<ExportedMessageRepository> {
      let stored: { headId: string | null; messages: StoredItem[] }
      try {
        stored = await loadMessages(threadId)
      } catch (error) {
        const local = localHistory.get(threadId)
        if (local && local.messages.length > 0) {
          return {
            headId: local.headId,
            messages: withOrphansReRooted(local.messages),
          }
        }
        throw new HistoryLoadError(
          'The past thread could not be loaded. Try again.',
          error,
        )
      }
      const remoteItems = stored.messages.map(toItem)
      const local = localHistory.get(threadId)
      const merged = withOrphansReRooted(
        messageOrder(remoteItems, local?.messages ?? []),
      )
      const headId =
        stored.headId && merged.some((item) => item.message.id === stored.headId)
          ? stored.headId
          : (merged.at(-1)?.message.id ?? null)
      const repository = { headId, messages: merged }
      localHistory.set(threadId, repository)
      return repository
    },
    async append(item) {
      const current = localHistory.get(threadId) ?? { headId: null, messages: [] }
      localHistory.set(threadId, {
        headId: item.message.id,
        messages: [
          ...current.messages.filter((m) => m.message.id !== item.message.id),
          item,
        ],
      })
      await appendMessage(threadId, toStored(item)).catch(() => undefined)
    },
    async update(item) {
      const current = localHistory.get(threadId) ?? { headId: null, messages: [] }
      localHistory.set(threadId, {
        headId: current.headId,
        messages: current.messages.map((m) =>
          m.message.id === item.message.id ? item : m,
        ),
      })
      await appendMessage(threadId, toStored(item)).catch(() => undefined)
    },
    async delete(items) {
      const ids = new Set(items.map((i) => i.message.id))
      const current = localHistory.get(threadId)
      if (current) {
        localHistory.set(threadId, {
          headId: current.headId,
          messages: current.messages.filter((m) => !ids.has(m.message.id)),
        })
      }
      await Promise.all(
        items.map((item) =>
          deleteMessage(threadId, item.message.id).catch(() => undefined),
        ),
      )
    },
  }
}
