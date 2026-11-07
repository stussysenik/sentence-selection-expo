import type {
  RemoteThreadInitializeResponse,
  RemoteThreadListAdapter,
  RemoteThreadListResponse,
  RemoteThreadMetadata,
  ThreadMessage,
} from '@assistant-ui/core'
import type { ThreadMetadata } from './api'
import { createThread, getThread, listThreads, updateThread } from './api'

function toMetadata(thread: ThreadMetadata): RemoteThreadMetadata {
  return {
    remoteId: thread.remoteId,
    status: thread.status,
    ...(thread.title ? { title: thread.title } : {}),
    ...(thread.custom ? { custom: thread.custom } : {}),
    ...(thread.lastMessageAt
      ? { lastMessageAt: new Date(thread.lastMessageAt) }
      : {}),
  }
}

function firstUserText(messages: readonly ThreadMessage[]): string | null {
  for (const message of messages) {
    if (message.role !== 'user') continue
    const text = message.content
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join(' ')
      .trim()
    if (text.length > 0) return text.slice(0, 80)
  }
  return null
}

function emptyStream(): ReadableStream {
  return new ReadableStream({
    start(controller) {
      controller.close()
    },
  })
}

export class ApiThreadListAdapter implements RemoteThreadListAdapter {
  private cache: RemoteThreadMetadata[] = []

  async list(): Promise<RemoteThreadListResponse> {
    try {
      const threads = await listThreads()
      this.cache = threads.map(toMetadata)
      return { threads: this.cache }
    } catch {
      // Retain last known threads so remote outages never crash the shell.
      return { threads: this.cache }
    }
  }

  async rename(remoteId: string, newTitle: string): Promise<void> {
    await updateThread(remoteId, { title: newTitle }).catch(() => undefined)
  }

  async updateCustom(
    remoteId: string,
    custom: Record<string, unknown> | undefined,
  ): Promise<void> {
    await updateThread(remoteId, { custom: custom ?? null }).catch(() => undefined)
  }

  async archive(remoteId: string): Promise<void> {
    await updateThread(remoteId, { status: 'archived' }).catch(() => undefined)
  }

  async unarchive(remoteId: string): Promise<void> {
    await updateThread(remoteId, { status: 'regular' }).catch(() => undefined)
  }

  async delete(remoteId: string): Promise<void> {
    await updateThread(remoteId, { status: 'archived' }).catch(() => undefined)
  }

  async initialize(
    threadId: string,
    options?: { custom?: Record<string, unknown> },
  ): Promise<RemoteThreadInitializeResponse> {
    try {
      const thread = await createThread({
        id: threadId,
        ...(options?.custom ? { custom: options.custom } : {}),
      })
      return { remoteId: thread.remoteId }
    } catch {
      // Revert to local thread id when remote creation is offline.
      return { remoteId: threadId }
    }
  }

  async generateTitle(
    remoteId: string,
    messages: readonly ThreadMessage[],
  ): Promise<ReadableStream> {
    const title = firstUserText(messages)
    if (title) await updateThread(remoteId, { title }).catch(() => undefined)
    return emptyStream()
  }

  async fetch(threadId: string): Promise<RemoteThreadMetadata> {
    try {
      return toMetadata(await getThread(threadId))
    } catch {
      const cached = this.cache.find((item) => item.remoteId === threadId)
      // Provide stub metadata when network lookup fails.
      return cached ?? { remoteId: threadId, status: 'regular' }
    }
  }
}
