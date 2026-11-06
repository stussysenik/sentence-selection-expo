import { compareText, terms } from './text'
import type { Candidate, IndexedSource, Sentence } from './types'

export type RankedSource = {
  indexed: IndexedSource
  score: number
  rank: number
}

export type ScoredCandidate = {
  candidate: Candidate
  score: number
  sourceRank: number
}

function termSet(text: string): Set<string> {
  return new Set(terms(text))
}

function documentFrequency(
  query: string[],
  docs: Array<Set<string>>,
): Map<string, number> {
  const frequencies = new Map<string, number>()

  for (const term of query) {
    let count = 0
    for (const doc of docs) if (doc.has(term)) count += 1
    frequencies.set(term, count)
  }

  return frequencies
}

function idfFor(
  term: string,
  frequencies: Map<string, number>,
  documentCount: number,
): number {
  const frequency = frequencies.get(term) ?? 0
  return Math.log((documentCount + 1) / (frequency + 1)) + 1
}

export function rankSources(
  prompt: string,
  indexedSources: IndexedSource[],
): RankedSource[] {
  const query = terms(prompt)
  if (indexedSources.length === 0) return []

  const docs = indexedSources.map((indexed) => ({
    indexed,
    title: termSet(indexed.source.title),
    body: termSet(indexed.source.text),
  }))
  const frequencies = documentFrequency(
    query,
    docs.map((doc) => new Set([...doc.title, ...doc.body])),
  )

  return docs
    .map((doc) => {
      let score = 0
      for (const term of query) {
        const idf = idfFor(term, frequencies, docs.length)
        if (doc.title.has(term)) score += idf * 2.2
        else if (doc.body.has(term)) score += idf
      }
      return { indexed: doc.indexed, score }
    })
    .sort(
      (a, b) =>
        b.score - a.score || compareText(a.indexed.source.id, b.indexed.source.id),
    )
    .map((item, rank) => ({ ...item, rank }))
}

export function candidateFor(
  indexed: IndexedSource,
  sentence: Sentence,
): Candidate {
  return {
    id: sentence.id,
    text: sentence.text,
    start: sentence.start,
    end: sentence.end,
    sourceId: indexed.source.id,
    sourceUrl: indexed.source.url,
    sourceTitle: indexed.source.title,
  }
}

export function allCandidates(
  prompt: string,
  indexedSources: IndexedSource[],
): ScoredCandidate[] {
  const ranked = rankSources(prompt, indexedSources)
  const result: ScoredCandidate[] = []

  for (const item of ranked) {
    for (const sentence of item.indexed.sentences) {
      result.push({
        candidate: candidateFor(item.indexed, sentence),
        score: 0,
        sourceRank: item.rank,
      })
    }
  }

  return result
}

export function scoreCandidates(
  prompt: string,
  indexedSources: IndexedSource[],
): ScoredCandidate[] {
  const query = terms(prompt)
  const ranked = rankSources(prompt, indexedSources)
  const sourceRanks = new Map(
    ranked.map((item) => [item.indexed.source.id, item.rank]),
  )
  const frequencies = documentFrequency(
    query,
    indexedSources.map((indexed) => termSet(indexed.source.text)),
  )

  const result: ScoredCandidate[] = []
  for (const item of ranked) {
    for (const sentence of item.indexed.sentences) {
      const available = termSet(sentence.text)
      let score = 0
      for (const term of query) {
        if (available.has(term)) {
          score += idfFor(term, frequencies, indexedSources.length)
        }
      }
      result.push({
        candidate: candidateFor(item.indexed, sentence),
        score,
        sourceRank:
          sourceRanks.get(item.indexed.source.id) ?? Number.MAX_SAFE_INTEGER,
      })
    }
  }

  return result.sort(
    (a, b) =>
      b.score - a.score ||
      a.sourceRank - b.sourceRank ||
      compareText(a.candidate.id, b.candidate.id),
  )
}
