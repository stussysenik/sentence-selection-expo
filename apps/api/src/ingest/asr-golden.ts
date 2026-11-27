/** Golden check for local ASR. Generates speech, transcribes it, scores the span. */

import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { terms } from '@repo/core'
import { createLocalTranscriber } from './asr'

const run = promisify(execFile)
const PHRASE = 'The term runs for twelve months. The budget was approved in Q3.'

const dir = await mkdtemp(join(tmpdir(), 'asr-golden-'))
try {
  const aiff = join(dir, 'phrase.aiff')
  const wav = join(dir, 'phrase.wav')
  await run('say', ['-o', aiff, PHRASE])
  await run('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    aiff,
    '-ar',
    '16000',
    '-ac',
    '1',
    wav,
  ])
  const wavBytes = await readFile(wav)

  const result = await createLocalTranscriber()(wavBytes, 'phrase.wav')
  const expected = new Set(terms(PHRASE))
  const actual = terms(result.text)
  const matched = actual.filter((term) => expected.has(term)).length
  const score = expected.size ? matched / expected.size : 0

  console.log(
    JSON.stringify({
      phrase: PHRASE,
      transcript: result.text.trim(),
      chunks: result.chunks?.length ?? 0,
      expectedTerms: expected.size,
      matched,
      score: Number(score.toFixed(2)),
      pass: score >= 0.6,
    }),
  )
  if (score < 0.6) process.exitCode = 1
} finally {
  await rm(dir, { recursive: true, force: true })
}
