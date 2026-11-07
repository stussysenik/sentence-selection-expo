import { describe, expect, test } from 'vitest'
import {
  SelectResponseSchema,
  SourceIdCollisionError,
  applyGates,
  benchmark,
  chooseCandidates,
  createMockComplete,
  decompose,
  heuristicPrompts,
  indexSource,
  indexSources,
  parseSelection,
  parseSentenceId,
  runSelection,
  sourceIdFromUrl,
  splitSentences,
  terms,
} from './index'
import type { Candidate, RejectionRecord, Source, Strategy } from './index'

const corpus: Source[] = [
  {
    id: 'sky',
    url: 'https://example.com/sky?utm_source=test',
    title: 'Why the sky is blue',
    text: 'Blue light scatters more than red light in the atmosphere. Sunlight contains every visible color. The ocean is not the reason.',
  },
  {
    id: 'volcanoes',
    url: 'https://example.com/volcanoes',
    title: 'How volcanoes work',
    text: 'Magma rises through cracks in the crust. Pressure builds until an eruption releases gas and lava. Volcanoes also form island chains.',
  },
  {
    id: 'passport',
    url: 'https://example.com/passport',
    title: 'Passport renewal',
    text: 'A passport renewal requires a photo and a fee. Processing takes several weeks. Check the expiry date before booking travel.',
  },
]

function candidates(): Candidate[] {
  const first = indexSource(corpus[0]!)
  const second = indexSource(corpus[1]!)
  return [first, second].flatMap((indexed) =>
    indexed.sentences.map((sentence) => ({
      id: sentence.id,
      text: sentence.text,
      start: sentence.start,
      end: sentence.end,
      sourceId: indexed.source.id,
      sourceUrl: indexed.source.url,
      sourceTitle: indexed.source.title,
    })),
  )
}

function selectQuery(
  query: string,
  mode: 'good' | 'prose' | 'out_of_set' | 'ungrounded',
  strategy: Strategy['name'] = 'lexical_floor',
) {
  const rejections: RejectionRecord[] = []
  return runSelection({
    requestId: 'req-test',
    query,
    llm: { complete: createMockComplete(mode), name: `mock:${mode}` },
    searchSources: async () => corpus,
    strategy,
    now: () => 0,
    onRejection: (record) => {
      rejections.push(record)
    },
  }).then((response) => ({ response, rejections }))
}

describe('text', () => {
  test('normalizes diacritics, removes stopwords, and stems terms', () => {
    expect(terms('Why does the café have running costs?')).toEqual([
      'cafe',
      'runn',
      'cost',
    ])
  })
})

describe('sentence splitter', () => {
  test('keeps abbreviations, decimals, and URLs intact while preserving offsets', () => {
    const text =
      'Dr. Smith paid 3.14 dollars. The U.S. team agreed. Visit https://example.com/a.b now.'
    const spans = splitSentences(text)

    expect(spans).toHaveLength(3)
    expect(spans[0]?.text).toBe('Dr. Smith paid 3.14 dollars.')
    expect(spans[1]?.text).toBe('The U.S. team agreed.')
    expect(spans[2]?.text).toBe('Visit https://example.com/a.b now.')

    for (const span of spans) {
      expect(text.slice(span.start, span.end)).toBe(span.text)
    }
  })

  test('treats paragraph breaks and numbered list items as boundaries', () => {
    const text = 'Why the sky is blue\n\n1. Light scatters\n2. The eye adapts'
    const spans = splitSentences(text)

    expect(spans.map((span) => span.text)).toEqual([
      'Why the sky is blue',
      '1. Light scatters',
      '2. The eye adapts',
    ])
  })

  test('does not split an ellipsis', () => {
    expect(splitSentences('Wait... what happened?')).toHaveLength(1)
  })
})

describe('indexer', () => {
  test('assigns stable ids and exact source offsets', () => {
    const indexed = indexSource(corpus[0]!)

    expect(indexed.sentences.map((sentence) => sentence.id)).toEqual([
      'sky_s_0',
      'sky_s_1',
      'sky_s_2',
    ])
    for (const sentence of indexed.sentences) {
      expect(indexed.source.text.slice(sentence.start, sentence.end)).toBe(
        sentence.text,
      )
      expect(parseSentenceId(sentence.id)?.sourceId).toBe('sky')
    }
  })

  test('keeps meaningful queries distinct and drops tracking params', () => {
    expect(sourceIdFromUrl('https://example.com/page?id=1')).not.toBe(
      sourceIdFromUrl('https://example.com/page?id=2'),
    )
    expect(sourceIdFromUrl('https://example.com/page?utm_source=x')).toBe(
      'example-com-page',
    )
    expect(sourceIdFromUrl('https://www.usa.gov/renew#top?hss_channel=tw')).toBe(
      sourceIdFromUrl('https://www.usa.gov/renew'),
    )
  })

  test('deduplicates canonical URLs and throws on id collisions', () => {
    const duplicate: Source = {
      ...corpus[0]!,
      id: 'sky-2',
      url: 'https://example.com/sky/#section',
    }
    expect(indexSources([corpus[0]!, duplicate])).toHaveLength(1)

    const collision: Source = {
      ...corpus[0]!,
      url: 'https://example.com/other',
    }
    expect(() => indexSources([corpus[0]!, collision])).toThrow(
      SourceIdCollisionError,
    )
  })
})

describe('gates', () => {
  test('accepts only strict JSON with a single valid id', () => {
    const pool = candidates()
    expect(parseSelection('{"selected":"sky_s_0"}')).toEqual({
      ok: true,
      id: 'sky_s_0',
    })
    expect(parseSelection('{"selected":"sky_s_0","extra":true}').ok).toBe(false)
    expect(parseSelection('{"selected":["sky_s_0"]}').ok).toBe(false)
    expect(parseSelection('```json\n{"selected":"sky_s_0"}\n```').ok).toBe(false)
    expect(parseSelection('The answer is sky_s_0.').ok).toBe(false)
    expect(
      applyGates('{"selected":"sky_s_99"}', 'Why is the sky blue?', pool).ok,
    ).toBe(false)
  })

  test('rejects ungrounded sentences', () => {
    const result = applyGates(
      '{"selected":"passport_s_0"}',
      'Why is the sky blue?',
      [
        ...candidates(),
        ...indexSource(corpus[2]!).sentences.map((sentence) => ({
          id: sentence.id,
          text: sentence.text,
          start: sentence.start,
          end: sentence.end,
          sourceId: 'passport',
          sourceUrl: corpus[2]!.url,
          sourceTitle: corpus[2]!.title,
        })),
      ],
    )

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.failure.gate).toBe('G4_GROUNDING')
  })

  test('rejects duplicate candidate ids as a uniqueness failure', () => {
    const [first] = candidates()
    const result = applyGates(
      `{"selected":"${first!.id}"}`,
      'Why is the sky blue?',
      [first!, first!],
    )

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.failure.gate).toBe('G3_UNIQUENESS')
  })
})

describe('strategies', () => {
  const indexed = indexSources(corpus)

  test('lexical floor keeps only the top lexical band', () => {
    const pool = chooseCandidates('Why is the sky blue?', indexed, {
      name: 'lexical_floor',
      topK: 10,
    })
    expect(pool.length).toBeGreaterThan(0)
    expect(pool.every((item) => item.sourceId === 'sky')).toBe(true)
  })

  test('top k is capped and deterministic', () => {
    const strategy: Strategy = { name: 'top_k_lexical', topK: 2 }
    const first = chooseCandidates('Why is the sky blue?', indexed, strategy)
    const second = chooseCandidates('Why is the sky blue?', indexed, strategy)
    expect(first).toHaveLength(2)
    expect(first).toEqual(second)
  })
})

describe('decomposition', () => {
  test('fans a compound question into standalone prompts', async () => {
    const result = await decompose(
      'Moving to Portugal with kids — healthcare, cost of living, schools',
    )
    expect(result.mode).toBe('heuristic')
    expect(result.prompts).toHaveLength(3)
    expect(
      result.prompts.every((prompt) =>
        prompt.startsWith('Moving to Portugal with kids:'),
      ),
    ).toBe(true)
  })

  test('falls back to the original prompt when the model returns prose', async () => {
    const result = await decompose('Two parts?', createMockComplete('prose'))
    expect(result.mode).toBe('fallback')
    expect(result.prompts).toEqual(['Two parts?'])
  })

  test('heuristic covers the same public input', () => {
    expect(heuristicPrompts('Why is the sky blue?')).toEqual([
      'Why is the sky blue',
    ])
  })
})

describe('pipeline', () => {
  test('returns selected sentences, citations, and verbatim offsets', async () => {
    const { response } = await selectQuery(
      'Why is the sky blue and how do volcanoes work?',
      'good',
    )

    expect(SelectResponseSchema.safeParse(response).success).toBe(true)
    expect(response.meta.selected).toBeGreaterThanOrEqual(2)
    expect(response.meta.rejected).toBe(0)
    expect(new Set(response.results.map((result) => result.prompt)).size).toBe(
      response.results.length,
    )

    for (const result of response.results) {
      if (result.status !== 'selected') continue
      const source = response.sources.find(
        (item) => item.id === result.selection.sourceId,
      )
      expect(source).toBeDefined()
      expect(source!.text.slice(result.selection.start, result.selection.end)).toBe(
        result.selection.text,
      )
    }
    expect(new Set(response.sources.map((source) => source.id)).size).toBe(
      response.sources.length,
    )
  })

  test('is deterministic across runs', async () => {
    const first = await selectQuery('Why is the sky blue?', 'good')
    const second = await selectQuery('Why is the sky blue?', 'good')
    expect(first.response).toEqual(second.response)
  })

  test('rejects prose, out-of-set ids, and ungrounded sentences with a gate code', async () => {
    const prose = await selectQuery('Why is the sky blue?', 'prose')
    expect(prose.response.results[0]?.status).toBe('rejected')
    expect(prose.rejections[0]?.gate).toBe('G1_PARSE')

    const outOfSet = await selectQuery('Why is the sky blue?', 'out_of_set')
    expect(outOfSet.rejections[0]?.gate).toBe('G2_MEMBERSHIP')

    const ungrounded = await selectQuery(
      'Why is the sky blue?',
      'ungrounded',
      'none',
    )
    expect(ungrounded.rejections[0]?.gate).toBe('G4_GROUNDING')
  })

  test('reports no candidates without calling the model', async () => {
    const response = await runSelection({
      requestId: 'req-empty',
      query: 'Why is the sky blue?',
      llm: { complete: createMockComplete('good'), name: 'mock:good' },
      searchSources: async () => [
        {
          id: 'unrelated',
          url: 'https://example.com/unrelated',
          title: 'Unrelated',
          text: 'Bananas are yellow.',
        },
      ],
      now: () => 0,
    })

    expect(response.results[0]?.status).toBe('rejected')
    if (response.results[0]?.status === 'rejected') {
      expect(response.results[0].rejection.gate).toBe('G0_NO_CANDIDATES')
    }
  })
})

describe('benchmark', () => {
  test('compares every strategy against every failure mode', async () => {
    const rows = await benchmark({
      corpus,
      queries: ['Why is the sky blue?'],
      strategies: [
        { name: 'lexical_floor', topK: 10 },
        { name: 'top_k_lexical', topK: 5 },
      ],
    })

    expect(rows).toHaveLength(8)
    expect(
      rows.filter((row) => row.mode === 'good').every((row) => row.selected === 1),
    ).toBe(true)
    expect(
      rows.filter((row) => row.mode === 'prose').every((row) => row.rejected === 1),
    ).toBe(true)
  })
})
