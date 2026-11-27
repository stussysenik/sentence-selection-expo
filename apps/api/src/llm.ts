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

type ProviderPreset = {
  baseUrl: string
  model: string
  key: (config: Config) => string | undefined
}

const PRESETS = {
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-20b',
    key: (config) => config.GROQ_API_KEY,
  },
  nvidia: {
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    model: 'meta/llama-3.3-70b-instruct',
    key: (config) => config.NVIDIA_NIM_API_KEY,
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.5-flash-lite',
    key: (config) => config.GEMINI_API_KEY,
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    key: (_config) => undefined,
  },
} satisfies Record<string, ProviderPreset>

type RealProviderName = keyof typeof PRESETS

function pickProvider(config: Config): RealProviderName | 'mock' {
  if (config.LLM_PROVIDER !== 'auto') return config.LLM_PROVIDER
  if (config.LLM_API_KEY) return 'openai'
  if (config.GROQ_API_KEY) return 'groq'
  if (config.NVIDIA_NIM_API_KEY) return 'nvidia'
  if (config.GEMINI_API_KEY) return 'gemini'
  return 'mock'
}

export function createLlm(config: Config): Llm {
  const provider = pickProvider(config)

  if (provider === 'mock') {
    return {
      complete: createMockComplete(config.MOCK_LLM_MODE),
      name: mockProviderName(config.MOCK_LLM_MODE),
    }
  }

  const preset = PRESETS[provider]
  const apiKey = config.LLM_API_KEY ?? preset.key(config)
  if (!apiKey) {
    throw new Error(`LLM_PROVIDER=${provider} but its API key is empty`)
  }

  const baseUrl = (config.LLM_BASE_URL ?? preset.baseUrl).replace(/\/+$/, '')
  const model = config.LLM_MODEL ?? preset.model
  const complete: Complete = async (input) => {
    const timeout = AbortSignal.timeout(config.LLM_TIMEOUT_MS)
    const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout

    let response: Response
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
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
      usage?: {
        prompt_tokens?: number
        completion_tokens?: number
        total_tokens?: number
        promptTokenCount?: number
        candidatesTokenCount?: number
        totalTokenCount?: number
      }
    }
    const content = payload.choices?.[0]?.message?.content
    if (typeof content !== 'string') {
      throw new ProviderError('LLM returned no text content.', response.status)
    }

    const usage = payload.usage
    if (usage && input.onUsage) {
      const inputTokens = usage.prompt_tokens ?? usage.promptTokenCount ?? 0
      const outputTokens =
        usage.completion_tokens ?? usage.candidatesTokenCount ?? 0
      input.onUsage({ inputTokens, outputTokens, calls: 1 })
    }

    return content
  }

  return { complete, name: `${provider}:${model}` }
}
