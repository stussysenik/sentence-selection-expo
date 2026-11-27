/** Local speech-to-text. Model loads once, lazily; nothing is sent off-machine. */

import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { pipeline } from '@huggingface/transformers'

const run = promisify(execFile)
const SAMPLE_RATE = 16_000

export type AsrChunk = { timestamp?: [number, number]; text: string }
export type AsrResult = { text: string; chunks?: AsrChunk[] }
export type Transcriber = (bytes: Uint8Array, name: string) => Promise<AsrResult>
type AsrPipeline = (
  audio: Float32Array,
  options?: { sampling_rate?: number; return_timestamps?: boolean },
) => Promise<AsrResult>

let modelPromise: Promise<Awaited<ReturnType<typeof pipeline>>> | null = null

function model(): Promise<Awaited<ReturnType<typeof pipeline>>> {
  modelPromise ??= pipeline(
    'automatic-speech-recognition',
    process.env.ASR_MODEL ?? 'onnx-community/whisper-tiny.en',
    { dtype: 'q8' },
  )
  return modelPromise
}

export function createLocalTranscriber(): Transcriber {
  return async (bytes, name) => {
    const ext = name.match(/\.[a-z0-9]+$/i)?.[0] ?? '.wav'
    const dir = await mkdtemp(join(tmpdir(), 'asr-'))
    const source = join(dir, `source${ext}`)
    const pcm = join(dir, 'audio.f32')
    try {
      await writeFile(source, bytes)
      await run('ffmpeg', [
        '-loglevel',
        'error',
        '-i',
        source,
        '-ar',
        String(SAMPLE_RATE),
        '-ac',
        '1',
        '-f',
        'f32le',
        pcm,
      ])
      const raw = await readFile(pcm)
      const aligned = raw.buffer.slice(
        raw.byteOffset,
        raw.byteOffset + raw.byteLength,
      )
      const audio = new Float32Array(aligned)
      const asr = (await model()) as unknown as AsrPipeline
      const output = await asr(audio, {
        sampling_rate: SAMPLE_RATE,
        return_timestamps: true,
      })
      return { text: output.text ?? '', chunks: output.chunks ?? [] }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}
