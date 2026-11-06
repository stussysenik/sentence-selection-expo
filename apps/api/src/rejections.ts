import { appendFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { RejectionLog, RejectionRecord } from '@repo/core'

export type MemoryRejectionLog = RejectionLog & {
  records: RejectionRecord[]
}

export function createMemoryRejectionLog(): MemoryRejectionLog {
  const records: RejectionRecord[] = []
  return {
    records,
    async append(record) {
      records.push(record)
    },
  }
}

export function createFileRejectionLog(path: string): RejectionLog {
  let ready: Promise<void> | null = null

  return {
    async append(record) {
      if (!ready) {
        ready = mkdir(dirname(path), { recursive: true }).then(() => undefined)
      }
      await ready
      await appendFile(path, `${JSON.stringify(record)}\n`, 'utf8')
    },
  }
}

export function createNoopRejectionLog(): RejectionLog {
  return { async append() {} }
}
