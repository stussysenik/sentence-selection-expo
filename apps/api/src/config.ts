import { z } from 'zod'
import { MOCK_MODES } from '@repo/core'

export const SOURCE_ADAPTER_NAMES = ['mock', 'paste', 'exa', 'tavily'] as const

export type SourceAdapterName = (typeof SOURCE_ADAPTER_NAMES)[number]

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  CORS_ORIGIN: z.string().default('*'),
  SOURCE_ADAPTERS: z
    .string()
    .default('mock')
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  CORPUS_DIR: z.string().optional(),
  PASTE_DIR: z.string().optional(),
  REJECTION_LOG_PATH: z.string().default('rejections.jsonl'),
  LLM_BASE_URL: z.string().default('https://api.openai.com/v1'),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  LLM_JSON_MODE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(45_000),
  MOCK_LLM_MODE: z.enum(MOCK_MODES).default('good'),
  EXA_API_KEY: z.string().optional(),
  EXA_RESULTS: z.coerce.number().int().min(1).max(10).default(5),
  TAVILY_API_KEY: z.string().optional(),
  TAVILY_RESULTS: z.coerce.number().int().min(1).max(10).default(5),
})

export type Config = z.infer<typeof EnvSchema> & {
  sourceAdapters: SourceAdapterName[]
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.parse(env)
  const sourceAdapters = parsed.SOURCE_ADAPTERS as SourceAdapterName[]

  for (const adapter of sourceAdapters) {
    if (!SOURCE_ADAPTER_NAMES.includes(adapter)) {
      throw new Error(`Unknown source adapter: ${adapter}`)
    }
    if (adapter === 'exa' && !parsed.EXA_API_KEY) {
      throw new Error('SOURCE_ADAPTERS includes exa but EXA_API_KEY is empty')
    }
    if (adapter === 'tavily' && !parsed.TAVILY_API_KEY) {
      throw new Error('SOURCE_ADAPTERS includes tavily but TAVILY_API_KEY is empty')
    }
    if (adapter === 'paste' && !parsed.PASTE_DIR) {
      throw new Error('SOURCE_ADAPTERS includes paste but PASTE_DIR is empty')
    }
  }

  return { ...parsed, sourceAdapters }
}
