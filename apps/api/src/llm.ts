import { createMockComplete, mockProviderName } from '@repo/core'
import type { Complete } from '@repo/core'
import type { Config } from './config'

export class ProviderError extends Error {
  readonly status: number
  readonly detail: string

  constructor(message: string, status = 0, detail = '') {
    super(message)
    this.name = 'ProviderError'
    this.status = status
    this.detail = detail
  }
}

export type Llm = {
  complete: Complete
  name: string
}

export function createLlm(config: Config): Llm {
  if (!config.LLM_API_KEY) {
    return {
      complete: createMockComplete(config.MOCK_LLM_MODE),
      name: mockProviderName(config.MOCK_LLM_MODE),
    }
  }

  const baseUrl = config.LLM_BASE_URL.replace(/\/+$/, '')
  const complete: Complete = async (input) => {
    const timeout = AbortSignal.timeout(config.LLM_TIMEOUT_MS)
    const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout

    let response: Response
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${config.LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: config.LLM_MODEL,
          temperature: 0,
          ...(config.LLM_JSON_MODE
            ? { response_format: { type: 'json_object' } }
            : {}),
          messages: [
            { role: 'system', content: input.system },
            { role: 'user', content: input.user },
          ],
        }),
        signal,
      })
    } catch (error) {
      if (signal.aborted) throw error
      throw new ProviderError('LLM request failed before a response.', 0)
    }

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 240)
      throw new ProviderError('LLM request failed.', response.status, detail)
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>
    }
    const content = payload.choices?.[0]?.message?.content
    if (typeof content !== 'string') {
      throw new ProviderError('LLM returned no text content.', response.status)
    }

    return content
  }

  return { complete, name: config.LLM_MODEL }
}
