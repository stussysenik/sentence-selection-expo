import { describe, expect, test } from 'vitest'
import { verifyUnit } from '@repo/core'
import {
  ACCEPTED_KINDS,
  UnsupportedFormatError,
  adapterFor,
  ingest,
  parseTesseractTsv,
  parseTimedTranscript,
  splitPdfPages,
} from './index'

const bytes = (text: string) => new TextEncoder().encode(text)
const clock = () => '2026-11-25T00:00:00.000Z'

function minimalPdf(content: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${content}) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf))
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xrefOffset = Buffer.byteLength(pdf)
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}

describe('format registry', () => {
  test('all seven hypermedia kinds are accepted', () => {
    expect(ACCEPTED_KINDS).toEqual([
      'text',
      'html',
      'pdf',
      'image',
      'audio',
      'video',
      'repo',
    ])
    expect(adapterFor('contract.pdf')?.kind).toBe('pdf')
    expect(adapterFor('page.html')?.kind).toBe('html')
    expect(adapterFor('call.mp3')?.kind).toBe('audio')
    expect(adapterFor('demo.mp4')?.kind).toBe('video')
    expect(adapterFor('scan.png')?.kind).toBe('image')
    expect(adapterFor('main.ts')?.kind).toBe('repo')
    expect(adapterFor('notes.md')?.kind).toBe('text')
  })

  test('unknown formats fail loudly', async () => {
    await expect(
      ingest({ name: 'x.exe', bytes: bytes('x') }),
    ).rejects.toBeInstanceOf(UnsupportedFormatError)
  })
})

describe('text and HTML adapters', () => {
  test('text produces offset pointers that round-trip', async () => {
    const result = await ingest({
      name: 'policy.txt',
      bytes: bytes('The term runs for twelve months. The fee is waived.'),
      now: clock,
    })
    expect(result.kind).toBe('text')
    expect(result.units.length).toBe(2)
    expect(result.units[0]?.pointer.kind).toBe('text')
    for (const unit of result.units) {
      expect(verifyUnit(unit, result.text).ok).toBe(true)
    }
  })

  test('HTML produces DOM path pointers', async () => {
    const result = await ingest({
      name: 'page.html',
      bytes: bytes('<html><body><p>First clause. Second clause.</p></body></html>'),
      now: clock,
    })
    expect(result.units.length).toBeGreaterThan(0)
    expect(result.units[0]?.pointer.kind).toBe('dom')
    if (result.units[0]?.pointer.kind === 'dom') {
      expect(result.units[0].pointer.path).toContain('p[1]')
    }
  })

  test('empty text is an honest empty state', async () => {
    const result = await ingest({ name: 'blank.txt', bytes: bytes(''), now: clock })
    expect(result.units).toEqual([])
    expect(result.issues).toContain('empty-document')
  })
})

describe('PDF adapter', () => {
  test('splits form feeds into pages', () => {
    expect(splitPdfPages('page one\n\fpage two')).toEqual(['page one', 'page two'])
  })

  test('extracts a real PDF text layer with page pointers', async () => {
    const result = await ingest({
      name: 'contract.pdf',
      bytes: minimalPdf('The term runs for twelve months.'),
      now: clock,
    })
    expect(result.units.length).toBeGreaterThan(0)
    expect(result.units[0]?.pointer.kind).toBe('pdf')
    if (result.units[0]?.pointer.kind === 'pdf') {
      expect(result.units[0].pointer.page).toBe(1)
    }
    expect(result.issues).toEqual([])
  }, 20_000)
})

describe('image adapter helpers', () => {
  test('Tesseract TSV parses word rows', () => {
    const tsv = [
      'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
      '5\t1\t1\t1\t1\t1\t10\t20\t30\t12\t95\tThe',
      '5\t1\t1\t1\t1\t2\t45\t20\t25\t12\t94\tterm',
    ].join('\n')
    expect(parseTesseractTsv(tsv)).toMatchObject([
      { word: 'The', left: 10 },
      { word: 'term', left: 45 },
    ])
  })
})

describe('audio and video adapters', () => {
  test('no transcript is an honest empty state, not a fake answer', async () => {
    for (const name of ['call.mp3', 'demo.mp4']) {
      const result = await ingest({
        name,
        bytes: new Uint8Array([1, 2, 3]),
        asr: false,
        now: clock,
      })
      expect(result.units).toEqual([])
      expect(result.issues).toContain('transcript-required')
    }
  })

  test('an SRT sidecar produces timecode units', async () => {
    const sidecar = [
      '1',
      '00:00:01,000 --> 00:00:05,000',
      'The budget was approved in Q3.',
      '',
      '2',
      '00:00:06,000 --> 00:00:09,000',
      'The term runs for twelve months.',
    ].join('\n')
    const result = await ingest({
      name: 'earnings.mp4',
      bytes: new Uint8Array([1, 2, 3]),
      sidecar,
      now: clock,
    })
    expect(result.units.length).toBe(2)
    expect(result.units[0]?.pointer.kind).toBe('timecode')
    if (result.units[0]?.pointer.kind === 'timecode') {
      expect(result.units[0].pointer.startMs).toBe(1000)
      expect(result.units[0].pointer.endMs).toBeGreaterThan(1000)
    }
    expect(result.issues).toEqual([])
  })

  test('local ASR produces timecode units without a sidecar', async () => {
    const transcriber = async () => ({
      text: ' The term runs for 12 months. The budget was approved in Q3.',
      chunks: [
        {
          timestamp: [0, 2.28] as [number, number],
          text: ' The term runs for 12 months.',
        },
        {
          timestamp: [2.28, 4.16] as [number, number],
          text: ' The budget was approved in Q3.',
        },
      ],
    })
    const result = await ingest(
      { name: 'call.wav', bytes: new Uint8Array([1, 2, 3]), now: clock },
      transcriber,
    )
    expect(result.issues).toEqual([])
    expect(result.parserVersion).toBe('whisper-tiny-en-1')
    expect(result.units.length).toBe(2)
    expect(result.units[0]?.pointer.kind).toBe('timecode')
    if (result.units[0]?.pointer.kind === 'timecode') {
      expect(result.units[0].pointer.startMs).toBe(0)
      expect(result.units[0].pointer.endMs).toBe(2280)
    }
  })

  test('a failed transcriber is an honest asr-unavailable state', async () => {
    const transcriber = async () => {
      throw new Error('model missing')
    }
    const result = await ingest(
      { name: 'call.wav', bytes: new Uint8Array([1, 2, 3]), now: clock },
      transcriber,
    )
    expect(result.units).toEqual([])
    expect(result.issues).toContain('asr-unavailable')
  })

  test('VTT clocks parse', () => {
    expect(
      parseTimedTranscript('WEBVTT\n\n00:00:02.500 --> 00:00:04.000\nHello.')[0],
    ).toMatchObject({
      startMs: 2500,
      endMs: 4000,
    })
  })
})

describe('code adapter', () => {
  test('produces line-range and blob-hash pointers', async () => {
    const source =
      'export function greet(name: string) {\n  return "hi " + name\n}\n'
    const result = await ingest({
      name: 'greet.ts',
      bytes: bytes(source),
      now: clock,
    })
    expect(result.units.length).toBe(1)
    expect(result.units[0]?.pointer.kind).toBe('code')
    if (result.units[0]?.pointer.kind === 'code') {
      expect(result.units[0].pointer.startLine).toBe(1)
      expect(result.units[0].pointer.endLine).toBe(3)
      expect(result.units[0].pointer.blobHash).toMatch(/^[0-9a-f]{16}$/)
    }
  })
})
