import { FEEDBACK_STATES } from '../foundation/interaction'

export type UploadState = 'idle' | 'loading' | 'success' | 'empty' | 'error'
export type FileKind =
  | 'pdf'
  | 'image'
  | 'audio'
  | 'video'
  | 'html'
  | 'text'
  | 'repo'

export const UPLOAD_LABELS: Record<UploadState, string> = {
  idle: FEEDBACK_STATES.idle.announcement,
  loading: FEEDBACK_STATES.loading.announcement,
  success: FEEDBACK_STATES.success.announcement,
  empty: 'Nothing found in scope',
  error: FEEDBACK_STATES.error.announcement,
}

export const FILE_NOUNS: Record<FileKind, string> = {
  pdf: 'PDF',
  image: 'Image',
  audio: 'Audio',
  video: 'Video',
  html: 'HTML',
  text: 'Text',
  repo: 'Code repo',
}

export type UploadFile = {
  id: string
  name: string
  kind: FileKind
  detail: string
  state: UploadState
  quote?: string
  pointer?: string
  version?: string
  capturedAt?: string
  unitIds?: readonly string[]
  issues?: readonly string[]
}

export const ACCEPT_ALL =
  '.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.mov,.m4v,.webm,.mkv,.html,.htm,.xhtml,.txt,.md,.csv,.json,.log,.ts,.tsx,.js,.jsx,.py,.go,.rs,.java,.rb,.c,.cpp,.swift,.kt,.srt,.vtt'

export const demoFiles: UploadFile[] = [
  {
    id: 'contract-set',
    name: 'contract-set.pdf',
    kind: 'pdf',
    detail: 'PDF · 312 pages',
    state: 'success',
    quote: 'The term runs for twelve months from the effective date.',
    pointer: 'p.14 · chars 812–871',
    version: 'v3',
    capturedAt: '2026-11-22',
  },
  {
    id: 'board-pack',
    name: 'board-pack.pdf',
    kind: 'pdf',
    detail: 'PDF · 148 pages',
    state: 'success',
    quote: 'The budget was approved in Q3.',
    pointer: 'p.7 · chars 220–245',
    version: 'v1',
    capturedAt: '2026-11-16',
  },
  {
    id: 'earnings',
    name: 'earnings.mp4',
    kind: 'video',
    detail: 'Video · 41 min',
    state: 'loading',
  },
  {
    id: 'policy',
    name: 'policy.jpg',
    kind: 'image',
    detail: 'Image · OCR',
    state: 'error',
  },
]

export const acceptedFormats = 'PDF · JPG · audio · MP4 · HTML · text · code repo'
