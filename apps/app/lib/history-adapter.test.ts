import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('./api', () => ({
  loadMessages: vi.fn(),
  appendMessage: vi.fn(() => Promise.resolve()),
  deleteMessage: vi.fn(() => Promise.resolve()),
}))

import type { ExportedMessageRepositoryItem } from '@assistant-ui/core'
import { createApiHistoryAdapter } from './history-adapter'
import { appendMessage, loadMessages } from './api'

const loadMock = vi.mocked(loadMessages)
const appendMock = vi.mocked(appendMessage)

type Stored = {
  message: Record<string, unknown>
  parentId: string | null
  runConfig?: unknown
}

function storedUser(id: string): Stored {
  return {
    parentId: null,
    message: {
      id,
      role: 'user',
      content: [{ type: 'text', text: 'Who won?' }],
      createdAt: '2026-11-07T23:00:00.000Z',
    },
  }
}

function storedAssistant(id: string, parentId: string | null): Stored {
  return {
    parentId,
    runConfig: {},
    message: {
      id,
      role: 'assistant',
      status: { type: 'complete', reason: 'unknown' },
      content: [{ type: 'data', name: 'retrieval', data: { requestId: id } }],
      createdAt: '2026-11-07T23:10:47.345Z',
    },
  }
}

function item(id: string, parentId: string | null): ExportedMessageRepositoryItem {
  return {
    parentId,
    message: {
      id,
      role: id.startsWith('u') ? 'user' : 'assistant',
      createdAt: new Date('2026-11-07T23:00:00.000Z'),
    } as never,
  }
}

beforeEach(() => {
  loadMock.mockReset()
  appendMock.mockClear()
})

describe('createApiHistoryAdapter', () => {
  test('a failed history load is reported, not silently returned as an empty thread', async () => {
    loadMock.mockRejectedValue(new Error('API unavailable'))

    const adapter = createApiHistoryAdapter('t-failure')

    await expect(adapter.load()).rejects.toThrow(/past thread/i)
  })

  test('a stored export whose parent message is missing opens with the orphan re-rooted', async () => {
    loadMock.mockResolvedValue({
      headId: 'a-export',
      messages: [storedAssistant('a-export', 'u-lost')],
    })

    const adapter = createApiHistoryAdapter('t-export')
    const repository = await adapter.load()

    expect(repository.messages).toHaveLength(1)
    expect(repository.messages[0]?.message.id).toBe('a-export')
    expect(repository.messages[0]?.parentId).toBeNull()
    expect(repository.messages[0]?.message.createdAt).toBeInstanceOf(Date)
    expect(repository.headId).toBe('a-export')
  })

  test('a same-session history keeps its locally written messages when the remote export lags behind', async () => {
    const adapter = createApiHistoryAdapter('t-merge')
    await adapter.append(item('u-local', null))
    await adapter.append(item('a-local', 'u-local'))

    loadMock.mockResolvedValue({
      headId: 'a-local',
      messages: [storedAssistant('a-local', 'u-local')],
    })

    const repository = await adapter.load()
    const ids = repository.messages.map((entry) => entry.message.id)

    expect(ids).toContain('u-local')
    expect(ids).toContain('a-local')
    expect(repository.messages.map((entry) => entry.parentId)).toContain('u-local')
    expect(repository.headId).toBe('a-local')
  })

  test('a complete stored export loads untouched', async () => {
    loadMock.mockResolvedValue({
      headId: 'a-happy',
      messages: [storedUser('u-happy'), storedAssistant('a-happy', 'u-happy')],
    })

    const adapter = createApiHistoryAdapter('t-happy')
    const repository = await adapter.load()

    expect(repository.messages.map((entry) => entry.message.id)).toEqual([
      'u-happy',
      'a-happy',
    ])
    expect(repository.headId).toBe('a-happy')
    expect(repository.messages[0]?.message.createdAt).toBeInstanceOf(Date)
  })
})
