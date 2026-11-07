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

export function createApiHistoryAdapter(threadId: string): ThreadHistoryAdapter {
  return {
    scopeId: threadId,
    async load(): Promise<ExportedMessageRepository> {
      const stored = await loadMessages(threadId)
      return {
        headId: stored.headId,
        messages: stored.messages.map((item) => ({
          parentId: item.parentId,
          message: reviveMessage(item.message),
          ...(item.runConfig !== undefined
            ? { runConfig: item.runConfig as RunConfig }
            : {}),
        })),
      }
    },
    async append(item) {
      await appendMessage(threadId, toStored(item))
    },
    async update(item) {
      await appendMessage(threadId, toStored(item))
    },
    async delete(items) {
      await Promise.all(
        items.map((item) => deleteMessage(threadId, item.message.id)),
      )
    },
  }
}
