import { describe, expect, test } from 'vitest'

import {
  buildFragmentHtml,
  cappedFontScale,
  FONT_SCALE_CAP,
} from './math-fragment-html'

describe('buildFragmentHtml', () => {
  test('embeds the raw tex as JSON and renders it with katex.render', () => {
    const html = buildFragmentHtml({ tex: 'x = \\frac{5}{3}' })
    expect(html).toContain('katex.render("x = \\\\frac{5}{3}"')
    expect(html).toContain('displayMode: false')
  })

  test('display mode only when asked', () => {
    expect(buildFragmentHtml({ tex: 'a', displayMode: true })).toContain(
      'displayMode: true',
    )
  })

  test('a tex payload cannot close the enclosing script tag', () => {
    const html = buildFragmentHtml({ tex: '</script><script>alert(1)</script>' })
    expect(html).not.toContain('</script><script>alert(1)</script>')
    expect(html).toContain('\\u003c/script>')
  })

  test('fontScale multiplies the base size and is capped at FONT_SCALE_CAP', () => {
    expect(buildFragmentHtml({ tex: 'a', fontScale: 1 })).toContain(
      'font-size:16px',
    )
    expect(buildFragmentHtml({ tex: 'a', fontScale: 2 })).toContain(
      'font-size:24px',
    )
    expect(buildFragmentHtml({ tex: 'a', fontScale: 3 })).toContain(
      `font-size:${16 * FONT_SCALE_CAP}px`,
    )
  })

  test('fonts are inlined as data URIs — no url(), @import, or resource load from the network', () => {
    const html = buildFragmentHtml({ tex: 'a' })
    expect(html).not.toContain('url(fonts/')
    expect(html).not.toContain('url(http')
    expect(html).not.toContain('@import')
    expect(html).not.toContain('<link')
    expect(html).not.toContain('src="http')
    expect(html).not.toContain('href="http')
    expect(html).toContain('data:font/woff2;base64,')
  })

  test('the payload asks katex to throw on error and posts rendered height + status', () => {
    const html = buildFragmentHtml({ tex: 'a' })
    expect(html).toContain('throwOnError: true')
    expect(html).toContain("postMessage('size:' + h)")
    expect(html).toContain("postMessage('rendered')")
    expect(html).toContain("postMessage('error')")
  })
})

describe('cappedFontScale', () => {
  test('returns 1 for zero, negative, or non-finite input', () => {
    expect(cappedFontScale(0)).toBe(1)
    expect(cappedFontScale(-2)).toBe(1)
    expect(cappedFontScale(Number.NaN)).toBe(1)
  })

  test('passes through in-range scales and caps above FONT_SCALE_CAP', () => {
    expect(cappedFontScale(1.25)).toBe(1.25)
    expect(cappedFontScale(2.5)).toBe(FONT_SCALE_CAP)
  })
})
