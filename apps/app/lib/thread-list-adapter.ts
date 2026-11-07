import type {
  RemoteThreadInitializeResponse,
  RemoteThreadListAdapter,
  RemoteThreadListResponse,
  RemoteThreadMetadata,
  ThreadMessage,
} from '@assistant-ui/core'
import type { ThreadMetadata } from './api'
import {
  createThread,
  deleteThread,
  getThread,
  listThreads,
  updateThread,
} from './api'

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
  async list(): Promise<RemoteThreadListResponse> {
    const threads = await listThreads()
    return { threads: threads.map(toMetadata) }
  }

  async rename(remoteId: string, newTitle: string): Promise<void> {
    await updateThread(remoteId, { title: newTitle })
  }

  async updateCustom(
    remoteId: string,
    custom: Record<string, unknown> | undefined,
  ): Promise<void> {
    await updateThread(remoteId, { custom: custom ?? null })
  }

  async archive(remoteId: string): Promise<void> {
    await updateThread(remoteId, { status: 'archived' })
  }

  async unarchive(remoteId: string): Promise<void> {
    await updateThread(remoteId, { status: 'regular' })
  }

  async delete(remoteId: string): Promise<void> {
    await deleteThread(remoteId)
  }

  async initialize(
    threadId: string,
    options?: { custom?: Record<string, unknown> },
  ): Promise<RemoteThreadInitializeResponse> {
    const thread = await createThread({
      id: threadId,
      ...(options?.custom ? { custom: options.custom } : {}),
    })
    return { remoteId: thread.remoteId }
  }

  async generateTitle(
    remoteId: string,
    messages: readonly ThreadMessage[],
  ): Promise<ReadableStream> {
    const title = firstUserText(messages)
    if (title) await updateThread(remoteId, { title })
    return emptyStream()
  }

  async fetch(threadId: string): Promise<RemoteThreadMetadata> {
    return toMetadata(await getThread(threadId))
  }
}
