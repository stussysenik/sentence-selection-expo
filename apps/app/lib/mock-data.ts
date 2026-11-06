import type { SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'

type MockEntry = {
  readonly keywords: readonly string[]
  readonly build: (query: string, strategy: StrategyName) => SelectResponse
}

const MINECRAFT_SOURCE =
  'A Nether Portal in Minecraft requires at least 10 blocks of obsidian arranged in a 4 by 5 rectangular frame. Once built, the player must ignite the interior using flint and steel to activate the obsidian portal.'

const WORLD_CUP_SOURCE =
  'The 2026 FIFA World Cup final concluded with a dramatic 3-2 victory at MetLife Stadium. Over eighty thousand spectators watched the decisive header seal the championship in extra time.'

const SOURDOUGH_SOURCE =
  'Preheat your Dutch oven to 450°F (232°C) for at least 45 minutes before baking. Bake the sourdough loaf covered for 20 minutes to trap steam, then uncover for 20 minutes to brown the crust.'

const APOLLO_SOURCE =
  'On July 20, 1969, the Apollo 11 Lunar Module touched down on the Sea of Tranquility. Commander Neil Armstrong and Lunar Module Pilot Buzz Aldrin became the first humans to walk on the lunar surface.'

const GENERAL_SOURCE =
  'Sentence selection extracts verifiable source fragments instead of generating ungrounded prose. Every answer preserves byte-accurate offsets pointing back to the original source document.'

const MOCK_ENTRIES: readonly MockEntry[] = [
  {
    keywords: ['minecraft', 'portal', 'nether', 'craft', 'game'],
    build: (query, strategy) => ({
      requestId: 'mock-minecraft',
      query,
      results: [
        {
          prompt: 'How to craft a Nether portal in Minecraft',
          status: 'selected',
          selection: {
            id: 'minecraft-wiki_s_0',
            text: 'A Nether Portal in Minecraft requires at least 10 blocks of obsidian arranged in a 4 by 5 rectangular frame.',
            start: 0,
            end: 108,
            sourceId: 'minecraft-wiki',
            sourceUrl: 'https://minecraft.wiki/w/Nether_portal',
            sourceTitle: 'Minecraft Wiki: Nether Portal Construction',
            citation: 1,
          },
          candidates: 8,
          strategy,
        },
      ],
      sources: [
        {
          id: 'minecraft-wiki',
          url: 'https://minecraft.wiki/w/Nether_portal',
          title: 'Minecraft Wiki: Nether Portal Construction',
          text: MINECRAFT_SOURCE,
          provider: 'Gaming Guide',
        },
      ],
      meta: {
        provider: 'mock-offline',
        decomposedBy: 'single',
        strategy,
        topK: 10,
        candidates: 8,
        selected: 1,
        rejected: 0,
        durationMs: 42,
      },
    }),
  },
  {
    keywords: ['world cup', 'fifa', 'score', 'football', 'soccer', 'sports'],
    build: (query, strategy) => ({
      requestId: 'mock-world-cup',
      query,
      results: [
        {
          prompt: '2026 World Cup final winner and match score',
          status: 'selected',
          selection: {
            id: 'sports-wire_s_0',
            text: 'The 2026 FIFA World Cup final concluded with a dramatic 3-2 victory at MetLife Stadium.',
            start: 0,
            end: 87,
            sourceId: 'sports-wire',
            sourceUrl: 'https://sportswire.example.com/worldcup2026-final',
            sourceTitle: 'World Cup 2026: Final Match Bulletin',
            citation: 1,
          },
          candidates: 12,
          strategy,
        },
      ],
      sources: [
        {
          id: 'sports-wire',
          url: 'https://sportswire.example.com/worldcup2026-final',
          title: 'World Cup 2026: Final Match Bulletin',
          text: WORLD_CUP_SOURCE,
          provider: 'Sports Wire',
        },
      ],
      meta: {
        provider: 'mock-offline',
        decomposedBy: 'single',
        strategy,
        topK: 10,
        candidates: 12,
        selected: 1,
        rejected: 0,
        durationMs: 38,
      },
    }),
  },
  {
    keywords: ['sourdough', 'bread', 'bake', 'baking', 'oven', 'recipe', 'temperature'],
    build: (query, strategy) => ({
      requestId: 'mock-sourdough',
      query,
      results: [
        {
          prompt: 'Baking temperature and time for sourdough bread',
          status: 'selected',
          selection: {
            id: 'bakers-journal_s_0',
            text: 'Preheat your Dutch oven to 450°F (232°C) for at least 45 minutes before baking.',
            start: 0,
            end: 79,
            sourceId: 'bakers-journal',
            sourceUrl: 'https://bakersjournal.example.com/sourdough-baking-guide',
            sourceTitle: "The Baker's Journal: Mastering Sourdough",
            citation: 1,
          },
          candidates: 6,
          strategy,
        },
      ],
      sources: [
        {
          id: 'bakers-journal',
          url: 'https://bakersjournal.example.com/sourdough-baking-guide',
          title: "The Baker's Journal: Mastering Sourdough",
          text: SOURDOUGH_SOURCE,
          provider: 'Culinary Press',
        },
      ],
      meta: {
        provider: 'mock-offline',
        decomposedBy: 'single',
        strategy,
        topK: 10,
        candidates: 6,
        selected: 1,
        rejected: 0,
        durationMs: 35,
      },
    }),
  },
  {
    keywords: ['apollo', 'moon', 'landing', 'armstrong', 'aldrin', '1969', 'history'],
    build: (query, strategy) => ({
      requestId: 'mock-apollo',
      query,
      results: [
        {
          prompt: 'Apollo 11 moon landing date and astronauts',
          status: 'selected',
          selection: {
            id: 'history-archive_s_1',
            text: 'Commander Neil Armstrong and Lunar Module Pilot Buzz Aldrin became the first humans to walk on the lunar surface.',
            start: 85,
            end: 198,
            sourceId: 'history-archive',
            sourceUrl: 'https://history.example.com/apollo-11-mission',
            sourceTitle: 'National Space Archives: Apollo 11 Log',
            citation: 1,
          },
          candidates: 10,
          strategy,
        },
      ],
      sources: [
        {
          id: 'history-archive',
          url: 'https://history.example.com/apollo-11-mission',
          title: 'National Space Archives: Apollo 11 Log',
          text: APOLLO_SOURCE,
          provider: 'Space History',
        },
      ],
      meta: {
        provider: 'mock-offline',
        decomposedBy: 'single',
        strategy,
        topK: 10,
        candidates: 10,
        selected: 1,
        rejected: 0,
        durationMs: 40,
      },
    }),
  },
]

export function getMockSourceById(
  id: string | undefined,
): SelectResponse['sources'][number] | undefined {
  if (!id) return undefined
  for (const entry of MOCK_ENTRIES) {
    const res = entry.build('', 'lexical_floor')
    const match = res.sources.find((s) => s.id === id)
    if (match) return match
  }
  return undefined
}

export function getMockSelectResponse(
  query: string,
  strategy: StrategyName = 'lexical_floor',
): SelectResponse {
  const normalized = query.toLowerCase()
  const matched = MOCK_ENTRIES.find((entry) =>
    entry.keywords.some((keyword) => normalized.includes(keyword)),
  )

  if (matched) return matched.build(query, strategy)

  return {
    requestId: 'mock-general',
    query,
    results: [
      {
        prompt: `Verified retrieval for "${query.trim()}"`,
        status: 'selected',
        selection: {
          id: 'general-reference_s_0',
          text: 'Sentence selection extracts verifiable source fragments instead of generating ungrounded prose.',
          start: 0,
          end: 95,
          sourceId: 'general-reference',
          sourceUrl: 'https://reference.example.com/sentence-selection',
          sourceTitle: 'Sentence Selection Architecture Reference',
          citation: 1,
        },
        candidates: 5,
        strategy,
      },
    ],
    sources: [
      {
        id: 'general-reference',
        url: 'https://reference.example.com/sentence-selection',
        title: 'Sentence Selection Architecture Reference',
        text: GENERAL_SOURCE,
        provider: 'Research Index',
      },
    ],
    meta: {
      provider: 'mock-offline',
      decomposedBy: 'single',
      strategy,
      topK: 10,
      candidates: 5,
      selected: 1,
      rejected: 0,
      durationMs: 25,
    },
  }
}

export const SAMPLE_QUERY = 'What is deterministic sentence selection?'
export const SAMPLE_SELECT_RESPONSE = getMockSelectResponse(
  SAMPLE_QUERY,
  'lexical_floor',
)

export const SAMPLE_QUERY_2 = 'How to craft a Nether portal in Minecraft'
export const SAMPLE_SELECT_RESPONSE_2 = getMockSelectResponse(
  SAMPLE_QUERY_2,
  'lexical_floor',
)

export const INITIAL_MESSAGES = [
  {
    role: 'user' as const,
    content: [{ type: 'text' as const, text: SAMPLE_QUERY }],
  },
  {
    role: 'assistant' as const,
    content: [
      {
        type: 'text' as const,
        text: 'Deterministic sentence selection extracts verifiable, byte-accurate source spans instead of generating ungrounded prose.',
      },
      {
        type: 'data' as const,
        name: 'retrieval' as const,
        data: SAMPLE_SELECT_RESPONSE,
      },
    ],
  },
  {
    role: 'user' as const,
    content: [{ type: 'text' as const, text: SAMPLE_QUERY_2 }],
  },
  {
    role: 'assistant' as const,
    content: [
      {
        type: 'text' as const,
        text: 'Nether portals require an obsidian frame ignited with flint and steel.',
      },
      {
        type: 'data' as const,
        name: 'retrieval' as const,
        data: SAMPLE_SELECT_RESPONSE_2,
      },
    ],
  },
]
