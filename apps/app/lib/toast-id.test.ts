import { describe, expect, test } from 'vitest'
import { allocateToastId } from './toast-id'

describe('toast id allocation', () => {
  test('same-batch allocations are strictly increasing', () => {
    const first = allocateToastId()
    const second = allocateToastId()
    const third = allocateToastId()
    expect(second).toBeGreaterThan(first)
    expect(third).toBeGreaterThan(second)
  })
})
