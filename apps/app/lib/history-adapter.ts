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

export function createApiHistoryAdapter(threadId: string): ThreadHistoryAdapter {
  return {
    scopeId: threadId,
    async load(): Promise<ExportedMessageRepository> {
      try {
        const stored = await loadMessages(threadId)
        const remoteRepository = {
          headId: stored.headId,
          messages: stored.messages.map((item) => ({
            parentId: item.parentId,
            message: reviveMessage(item.message),
            ...(item.runConfig !== undefined
              ? { runConfig: item.runConfig as RunConfig }
              : {}),
          })),
        }
        localHistory.set(threadId, remoteRepository)
        return remoteRepository
      } catch {
        // Fall back to memory so query threads survive API disconnection.
        return localHistory.get(threadId) ?? { headId: null, messages: [] }
      }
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
