import { describe, expect, it } from 'vitest'
import { FEEDBACK_STATES } from '../foundation/interaction'
import { demoFiles, FILE_NOUNS, UPLOAD_LABELS } from './model'

describe('upload fixture contract', () => {
  it('labels all five states and reuses the foundation for four', () => {
    expect(Object.keys(UPLOAD_LABELS)).toEqual([
      'idle',
      'loading',
      'success',
      'empty',
      'error',
    ])
    expect(UPLOAD_LABELS.idle).toBe(FEEDBACK_STATES.idle.announcement)
    expect(UPLOAD_LABELS.loading).toBe(FEEDBACK_STATES.loading.announcement)
    expect(UPLOAD_LABELS.success).toBe(FEEDBACK_STATES.success.announcement)
    expect(UPLOAD_LABELS.error).toBe(FEEDBACK_STATES.error.announcement)
    expect(UPLOAD_LABELS.empty.length).toBeGreaterThan(0)
  })

  it('names every fixture format with a noun', () => {
    for (const file of demoFiles) {
      expect(FILE_NOUNS[file.kind].length).toBeGreaterThan(0)
    }
  })

  it('keeps evidence pointers lossless: quote, version, and capture time', () => {
    const grounded = demoFiles.filter((file) => file.quote !== undefined)
    expect(grounded.length).toBeGreaterThan(0)
    for (const file of grounded) {
      expect(file.pointer?.length).toBeGreaterThan(0)
      expect(file.version?.length).toBeGreaterThan(0)
      expect(file.capturedAt?.length).toBeGreaterThan(0)
    }
  })
})
