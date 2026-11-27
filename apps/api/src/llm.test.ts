import { afterEach, describe, expect, test, vi } from 'vitest'
import { loadConfig } from './config'
import { createLlm } from './llm'

afterEach(() => {
  vi.unstubAllGlobals()
})

function geminiConfig() {
  return loadConfig({
    PORT: '8787',
    LLM_PROVIDER: 'gemini',
    GEMINI_API_KEY: 'test-gemini-key',
    REJECTION_LOG_PATH: '/tmp/sentence-selection-test.jsonl',
  })
}

describe('createLlm gemini provider', () => {
  test('names the preset from the configured key', () => {
    const llm = createLlm(geminiConfig())
    expect(llm.name).toBe('gemini:gemini-3.5-flash-lite')
  })

  test('posts chat completions to the OpenAI-compatible endpoint with the key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"selected":"sky#1"}' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const llm = createLlm(geminiConfig())
    const out = await llm.complete({
      task: 'select',
      system: 'pick one',
      user: 'candidates',
    })

    expect(out).toBe('{"selected":"sky#1"}')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    )
    expect((init.headers as Record<string, string>).authorization).toBe(
      'Bearer test-gemini-key',
    )
    const body = JSON.parse(String(init.body)) as { model: string }
    expect(body.model).toBe('gemini-3.5-flash-lite')
  })

  test('reports provider token usage through onUsage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"selected":"sky#1"}' } }],
            usage: { prompt_tokens: 120, completion_tokens: 9, total_tokens: 129 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    )

    const onUsage = vi.fn()
    await createLlm(geminiConfig()).complete({
      task: 'select',
      system: 'pick one',
      user: 'candidates',
      onUsage,
    })

    expect(onUsage).toHaveBeenCalledWith({
      inputTokens: 120,
      outputTokens: 9,
      calls: 1,
    })
  })
})
