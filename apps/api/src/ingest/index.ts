import { allAdapters } from './adapters'
import type { Transcriber } from './asr'
import {
  UnsupportedFormatError,
  type Adapter,
  type FileKind,
  type IngestInput,
  type IngestOutput,
} from './types'

const defaultAdapters = allAdapters()

export const ACCEPTED_KINDS: readonly FileKind[] = defaultAdapters.map(
  (adapter) => adapter.kind,
)

export function adapterFor(
  name: string,
  transcriber?: Transcriber,
): Adapter | undefined {
  const adapters = transcriber ? allAdapters(transcriber) : defaultAdapters
  return adapters.find((adapter) => adapter.accepts(name))
}

export async function ingest(
  input: IngestInput,
  transcriber?: Transcriber,
): Promise<IngestOutput> {
  const adapter = adapterFor(input.name, transcriber)
  if (!adapter) throw new UnsupportedFormatError(input.name)
  return adapter.ingest(input)
}

export * from './types'
export { asrCues, allAdapters } from './adapters'
export {
  createLocalTranscriber,
  type AsrChunk,
  type AsrResult,
  type Transcriber,
} from './asr'
export {
  parseClock,
  parseTesseractTsv,
  parseTimedTranscript,
  splitPdfPages,
} from './adapters'
