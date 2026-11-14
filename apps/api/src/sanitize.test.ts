import { describe, expect, test } from 'vitest'

import { sanitizeMarkup, sanitizeToText } from './sanitize'
import { deriveBlocks } from './blocks'

describe('sanitizeMarkup', () => {
  test('neutralizes script payloads with their contents', () => {
    const out = sanitizeMarkup(
      '<p>Safe</p><script>steal()</script><img src="https://example.com/x.png">',
    )
    expect(out).toContain('<p>Safe</p>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('steal()')
    expect(out).toContain('src="https://example.com/x.png"')
  })

  test('strips event handlers and style attributes', () => {
    const out = sanitizeMarkup(
      '<img src="https://example.com/x.png" onerror="alert(1)" style="width:99%">',
    )
    expect(out).not.toContain('onerror')
    expect(out).not.toContain('style=')
  })

  test('rejects javascript: and relative URLs on anchors and images', () => {
    const out = sanitizeMarkup(
      '<a href="javascript:alert(1)">x</a><a href="/relative/path">y</a><a href="https://example.com/ok">z</a><img src="relative.png"><img src="https://example.com/ok.png">',
    )
    expect(out).not.toContain('javascript:')
    expect(out.match(/<a/g) ?? []).toHaveLength(3)
    expect(out).toMatch(/<a>x<\/a>|<a>y<\/a>/)
    expect(out).toContain('href="https://example.com/ok"')
    const imgs = out.match(/<img[^>]*>/g) ?? []
    expect(imgs.some((tag) => tag.includes('relative.png'))).toBe(false)
    expect(imgs.some((tag) => tag.includes('https://example.com/ok.png'))).toBe(
      true,
    )
  })

  test('no iframe, object, embed survive', () => {
    const out = sanitizeMarkup(
      '<iframe src="https://evil.example">payload</iframe><object data="x">y</object><p>k</p>',
    )
    expect(out).not.toContain('iframe')
    expect(out).not.toContain('object')
    expect(out).toContain('k')
  })
})

describe('deriveBlocks', () => {
  test('derives heading/paragraph/list/table/figure in order with raw ranges', () => {
    const raw =
      '<h2>Intro</h2><p>Alpha beta.</p><ul><li>one</li><li>two</li></ul><table><tr><td>c1</td></tr></table><figure><img src="https://example.com/f.png" alt="fig"><figcaption>cap</figcaption></figure>'
    const blocks = deriveBlocks(raw)
    expect(blocks.map((block) => block.kind)).toEqual([
      'heading',
      'paragraph',
      'list',
      'table',
      'figure',
    ])
    expect(blocks[0]?.level).toBe(2)
    for (const block of blocks) {
      expect(block.start).toBeGreaterThanOrEqual(0)
      expect(block.end).toBeGreaterThan(block.start)
      expect(raw.slice(block.start, block.end).length).toBe(block.end - block.start)
    }
    expect(blocks.map((block) => block.start)).toEqual(
      [...blocks.map((block) => block.start)].sort((a, b) => a - b),
    )
    expect(blocks.find((block) => block.kind === 'figure')?.html).toContain(
      'https://example.com/f.png',
    )
    expect(blocks.every((block) => !block.html.includes('<script'))).toBe(true)
  })

  test('plain text fallback yields paragraph blocks with absolute ranges', () => {
    const raw = 'First paragraph here.\n\nSecond paragraph follows.\n'
    const blocks = deriveBlocks(raw)
    expect(blocks.map((block) => block.kind)).toEqual(['paragraph', 'paragraph'])
    expect(blocks[0]?.text).toContain('First paragraph')
    const first = blocks[0]
    if (!first) throw new Error('expected a first paragraph block')
    expect(raw.slice(first.start, first.end)).toContain('First paragraph')
    expect(blocks[1]?.text).toContain('Second paragraph')
  })

  test('markdown headings become heading blocks', () => {
    const raw = '# Title\n\nSome text.\n'
    const blocks = deriveBlocks(raw)
    expect(blocks[0]?.kind).toBe('heading')
    expect(blocks[0]?.level).toBe(1)
  })

  test('script contents never leak into any block', () => {
    const raw = '<p>visible <script>secret_marker()</script>text</p>'
    const blocks = deriveBlocks(raw)
    expect(
      blocks.every(
        (block) =>
          !block.text.includes('secret_marker') &&
          !block.html.includes('secret_marker'),
      ),
    ).toBe(true)
  })
})

describe('sanitizeToText', () => {
  test('collapses to single-line plain text', () => {
    expect(sanitizeToText('<p>Hello   <b>world</b></p>\n<p>again</p>')).toBe(
      'Hello world again',
    )
  })
})

describe('deriveBlocks failure paths (block-split failures)', () => {
  test('empty and whitespace input yield zero blocks, never a throw', () => {
    expect(deriveBlocks('')).toEqual([])
    expect(deriveBlocks('   \n\n  \n')).toEqual([])
  })

  test('plain-text over the block cap is truncated, ranges stay valid', () => {
    const raw = Array.from({ length: 500 }, (_, i) => `Paragraph ${i}.`).join(
      '\n\n',
    )
    const blocks = deriveBlocks(raw)
    expect(blocks.length).toBe(400)
    for (const block of blocks) {
      expect(block.start).toBeGreaterThanOrEqual(0)
      expect(block.end).toBeGreaterThan(block.start)
      expect(block.end).toBeLessThanOrEqual(raw.length)
    }
  })

  test('unclosed/broken markup never throws and ranges stay in-bounds', () => {
    const raw = '<p>unclosed <b>bold<p>second <table><tr><td>cell'
    const blocks = deriveBlocks(raw)
    for (const block of blocks) {
      expect(block.start).toBeGreaterThanOrEqual(0)
      expect(block.end).toBeLessThanOrEqual(raw.length)
      expect(block.end).toBeGreaterThan(block.start)
    }
  })

  test('markup whose visible text is empty yields zero blocks', () => {
    expect(deriveBlocks('<p>   </p>\n\n<script>only_marker()</script>')).toEqual([])
  })
})
