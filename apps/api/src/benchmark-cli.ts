import { benchmark, DEFAULT_STRATEGIES } from '@repo/core'
import type { BenchmarkRow, GateCode } from '@repo/core'
import { defaultCorpusDir, loadCorpus } from './corpus'

const QUERIES = [
  'Why is the sky blue and how do volcanoes work?',
  'Moving to Portugal with kids — healthcare, cost of living, schools',
  'How do I renew a passport and what does Medicare cover?',
  'What supplements help sleep and how much does a SAT tutor cost?',
  'Why is the sky blue?',
]

type Summary = {
  mode: string
  strategy: string
  candidates: number
  selected: number
  rejected: number
  gates: Partial<Record<GateCode, number>>
}

function summarize(rows: BenchmarkRow[]): Summary[] {
  const groups = new Map<string, Summary>()

  for (const row of rows) {
    const key = `${row.mode}|${row.strategy}`
    const current = groups.get(key) ?? {
      mode: row.mode,
      strategy: row.strategy,
      candidates: 0,
      selected: 0,
      rejected: 0,
      gates: {},
    }

    current.candidates += row.candidates
    current.selected += row.selected
    current.rejected += row.rejected
    for (const [gate, count] of Object.entries(row.gates)) {
      const code = gate as GateCode
      current.gates[code] = (current.gates[code] ?? 0) + (count ?? 0)
    }
    groups.set(key, current)
  }

  return [...groups.values()]
}

function gateCell(gates: Partial<Record<GateCode, number>>): string {
  const entries = Object.entries(gates).filter(([, count]) => count > 0)
  if (entries.length === 0) return '-'
  return entries.map(([gate, count]) => `${gate}:${count}`).join(' ')
}

async function main(): Promise<void> {
  const corpus = await loadCorpus(process.env.CORPUS_DIR ?? defaultCorpusDir())
  const rows = await benchmark({
    corpus,
    queries: QUERIES,
    strategies: DEFAULT_STRATEGIES,
  })
  const summary = summarize(rows)

  console.log('| mode | strategy | candidates | selected | rejected | gates |')
  console.log('| --- | --- | ---: | ---: | ---: | --- |')
  for (const row of summary) {
    console.log(
      `| ${row.mode} | ${row.strategy} | ${row.candidates} | ${row.selected} | ${row.rejected} | ${gateCell(row.gates)} |`,
    )
  }

  const good = summary
    .filter((row) => row.mode === 'good' && row.rejected === 0)
    .sort((a, b) => a.candidates - b.candidates || b.selected - a.selected)
  const winner = good[0]
  if (winner) {
    console.log(
      `\nGood-mode winner: ${winner.strategy} (${winner.candidates} candidates, ${winner.selected} selected, ${winner.rejected} rejected).`,
    )
  } else {
    console.log('\nGood-mode winner: none (rejections present).')
  }
}

await main()
