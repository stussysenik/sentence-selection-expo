import { describe, expect, test } from 'vitest'
import { createMcpHandler } from './server'

function handler() {
  return createMcpHandler({
    apiUrl: 'http://localhost:8787',
    fetchImpl: (async () =>
      new Response(JSON.stringify({ ok: true, units: 1 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch,
  })
}

describe('MCP server', () => {
  test('initialize returns protocol and server info', async () => {
    const response = await handler().handle({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
    })
    expect(response).toMatchObject({
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: { name: 'sentence-selection' },
      },
    })
  })

  test('tools/list exposes exactly the five engine tools', async () => {
    const response = await handler().handle({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
    })
    const result = response?.result as { tools: { name: string }[] }
    expect(result.tools.map((tool) => tool.name)).toEqual([
      'ingest_source',
      'select_sentences',
      'verify_answer',
      'replay_decision',
      'search_web',
    ])
  })

  test('verify_answer proves a span round-trips', async () => {
    const response = await handler().handle({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'verify_answer',
        arguments: {
          text: 'The term runs for twelve months.',
          sourceText: 'The term runs for twelve months.',
          start: 0,
          end: 32,
        },
      },
    })
    const result = response?.result as { content: { text: string }[] }
    expect(JSON.parse(result.content[0]?.text ?? '')).toEqual({
      ok: true,
      reason: 'verified',
    })
  })

  test('verify_answer rejects a fabricated span', async () => {
    const response = await handler().handle({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'verify_answer',
        arguments: {
          text: 'The term runs for fifty months.',
          sourceText: 'The term runs for twelve months.',
          start: 0,
          end: 31,
        },
      },
    })
    const result = response?.result as { content: { text: string }[] }
    expect(JSON.parse(result.content[0]?.text ?? '')).toMatchObject({ ok: false })
  })

  test('unknown methods are JSON-RPC errors, notifications are silent', async () => {
    const error = await handler().handle({ jsonrpc: '2.0', id: 5, method: 'nope' })
    expect(error?.error).toMatchObject({ code: -32601 })
    expect(
      await handler().handle({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      }),
    ).toBeNull()
  })
})
