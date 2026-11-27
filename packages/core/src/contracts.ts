import { z } from 'zod'
import type { StrategyName } from './types'

export const StrategyNameSchema = z.enum(['none', 'lexical_floor', 'top_k_lexical'])

export const SelectRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(2000),
    requestId: z.string().trim().min(1).max(200).optional(),
    threadId: z.string().trim().min(1).max(200).optional(),
    strategy: StrategyNameSchema.optional(),
    topK: z.number().int().min(1).max(50).optional(),
  })
  .strict()

export type SelectRequest = z.infer<typeof SelectRequestSchema>

const SourceIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)
const SentenceIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*_s_\d+$/)

export const SourceSchema = z
  .object({
    id: SourceIdSchema,
    url: z.string().min(1),
    title: z.string(),
    text: z.string(),
    provider: z.string().optional(),
    fetchedAt: z.string().optional(),
  })
  .strict()

export const GateCodeSchema = z.enum([
  'G0_NO_CANDIDATES',
  'G1_PARSE',
  'G1_SHAPE',
  'G2_MEMBERSHIP',
  'G3_UNIQUENESS',
  'G4_GROUNDING',
  'G5_RUNTIME',
  'G6_ENGINE',
])

const AdapterReportSchema = z
  .object({
    name: z.string().min(1),
    ok: z.boolean(),
    sources: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  })
  .strict()

const LinkOutcomeSchema = z
  .object({
    url: z.string().min(1),
    status: z.enum([
      'ok',
      'disabled',
      'skipped',
      'unreadable',
      'timeout',
      'too_large',
      'bad_content_type',
    ]),
    reason: z.string().max(200).optional(),
  })
  .strict()

const DegradedNoteSchema = z
  .object({
    stage: z.enum(['decompose', 'select', 'search', 'persist', 'engine']),
    reason: z.string().min(1).max(200),
  })
  .strict()

export const CostSchema = z
  .object({
    estimatedInputTokens: z.number().int().nonnegative(),
    estimatedOutputTokens: z.number().int().nonnegative(),
    usd: z.number().nonnegative(),
    priced: z.boolean(),
    provider: z.string(),
    estimated: z.boolean(),
    calls: z.number().int().nonnegative(),
    source: z.enum(['provider', 'estimate']),
  })
  .strict()

const DerivedStepSchema = z
  .object({
    latex: z.string().max(2000),
    status: z.enum(['unchecked', 'checked', 'failed']),
    citeIndex: z.number().int().positive().optional(),
    // engine's short reason for a non-checked step; absent when the engine gives none
    detail: z.string().max(200).optional(),
  })
  .strict()

const DerivedBlockSchema = z
  .object({
    class: z.enum(['computed', 'verified']),
    label: z.string().max(200).optional(),
    // engine's terminal value (e.g. solution_latex); the ∴ line renders only from this
    solution: z.string().max(2000).optional(),
    steps: z.array(DerivedStepSchema).max(30),
  })
  .strict()

export const PublicRejectionSchema = z
  .object({
    gate: GateCodeSchema,
    message: z.string(),
  })
  .strict()

const SelectedOutcomeSchema = z
  .object({
    prompt: z.string(),
    status: z.literal('selected'),
    selection: z
      .object({
        id: SentenceIdSchema,
        text: z.string(),
        start: z.number().int().nonnegative(),
        end: z.number().int().nonnegative(),
        sourceId: SourceIdSchema,
        sourceUrl: z.string(),
        sourceTitle: z.string(),
        citation: z.number().int().positive(),
      })
      .strict(),
    candidates: z.number().int().nonnegative(),
    strategy: StrategyNameSchema,
  })
  .strict()

const RejectedOutcomeSchema = z
  .object({
    prompt: z.string(),
    status: z.literal('rejected'),
    rejection: PublicRejectionSchema,
    candidates: z.number().int().nonnegative(),
    strategy: StrategyNameSchema,
  })
  .strict()

export const SelectResponseSchema = z
  .object({
    requestId: z.string(),
    query: z.string(),
    results: z.array(
      z.discriminatedUnion('status', [
        SelectedOutcomeSchema,
        RejectedOutcomeSchema,
      ]),
    ),
    sources: z.array(SourceSchema),
    derived: z.array(DerivedBlockSchema).max(20).optional(),
    meta: z
      .object({
        provider: z.string(),
        decomposedBy: z.enum(['llm', 'heuristic', 'fallback']),
        strategy: StrategyNameSchema,
        topK: z.number().int().positive(),
        candidates: z.number().int().nonnegative(),
        selected: z.number().int().nonnegative(),
        rejected: z.number().int().nonnegative(),
        durationMs: z.number().int().nonnegative(),
        persisted: z.boolean().optional(),
        adapters: z.array(AdapterReportSchema).optional(),
        links: z.array(LinkOutcomeSchema).optional(),
        degraded: DegradedNoteSchema.optional(),
        // server hint (design D8); absent → app renders the complex skeleton
        mathComplexity: z.enum(['none', 'simple', 'complex']).optional(),
        cost: CostSchema.optional(),
      })
      .strict(),
  })
  .strict()

export type SelectResponse = z.infer<typeof SelectResponseSchema>
export type DerivedStep = z.infer<typeof DerivedStepSchema>
export type DerivedBlock = z.infer<typeof DerivedBlockSchema>

export function isStrategyName(value: unknown): value is StrategyName {
  return StrategyNameSchema.safeParse(value).success
}
