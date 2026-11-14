import { describe, expect, test } from 'vitest'

import {
  decodeEntities,
  parseFigure,
  parseList,
  parsePreParagraph,
  parseTable,
  toFlow,
  parseHtml,
} from './inline-html'

const flowText = (html: string) => JSON.stringify(toFlow(parseHtml(html)))

describe('decodeEntities', () => {
  test('named entities decode', () => {
    expect(decodeEntities('a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos;')).toBe(
      'a & b <c> "d" \'e\'',
    )
  })
  test('numeric entities decode, hex and decimal', () => {
    expect(decodeEntities('&#65;&#x42;&#x43;')).toBe('ABC')
  })
  test('nbsp decodes to a space', () => {
    expect(decodeEntities('a&nbsp;b')).toBe('a b')
  })
  test('unknown entity survives as literal text', () => {
    expect(decodeEntities('&nosuchentity;')).toBe('&nosuchentity;')
  })
  test('out-of-range codepoint survives', () => {
    expect(decodeEntities('&#xFFFFFF;')).toBe('&#xFFFFFF;')
  })
})

describe('toFlow', () => {
  test('plain text with entities', () => {
    expect(flowText('a &amp; b')).toBe(
      JSON.stringify([{ type: 'text', text: 'a & b' }]),
    )
  })
  test('bold/italic nest', () => {
    expect(flowText('<strong>a <em>b</em></strong>')).toBe(
      JSON.stringify([
        {
          type: 'bold',
          children: [
            { type: 'text', text: 'a ' },
            { type: 'italic', children: [{ type: 'text', text: 'b' }] },
          ],
        },
      ]),
    )
  })
  test('br becomes a break; surrounding breaks collapse', () => {
    expect(flowText('a<br><br>b')).toBe(
      JSON.stringify([
        { type: 'text', text: 'a' },
        { type: 'break' },
        { type: 'text', text: 'b' },
      ]),
    )
  })
  test('http link keeps href; javascript link degrades to text', () => {
    expect(flowText('<a href="https://example.com">x</a>')).toBe(
      JSON.stringify([
        {
          type: 'link',
          href: 'https://example.com',
          children: [{ type: 'text', text: 'x' }],
        },
      ]),
    )
    expect(flowText('<a href="javascript:alert(1)">x</a>')).toBe(
      JSON.stringify([{ type: 'text', text: 'x' }]),
    )
  })
  test('code is verbatim text, never re-parsed', () => {
    expect(flowText('<code>&lt;b&gt;not bold&lt;/b&gt;</code>')).toBe(
      JSON.stringify([{ type: 'code', text: '<b>not bold</b>' }]),
    )
  })
  test('script subtree is dropped entirely', () => {
    expect(flowText('a<script>alert(1)</script>b')).toBe(
      JSON.stringify([
        { type: 'text', text: 'a' },
        { type: 'text', text: 'b' },
      ]),
    )
  })
  test('blockish tags in flow flatten to breaks', () => {
    expect(flowText('<p>one</p><p>two</p>')).toBe(
      JSON.stringify([
        { type: 'text', text: 'one' },
        { type: 'break' },
        { type: 'text', text: 'two' },
      ]),
    )
  })
  test('mark/sup/sub map to their node types', () => {
    expect(flowText('<mark>h</mark><sup>2</sup><sub>x</sub>')).toBe(
      JSON.stringify([
        { type: 'mark', children: [{ type: 'text', text: 'h' }] },
        { type: 'sup', children: [{ type: 'text', text: '2' }] },
        { type: 'sub', children: [{ type: 'text', text: 'x' }] },
      ]),
    )
  })
})

describe('parseList', () => {
  test('flat list items with markers omitted from flow', () => {
    const view = parseList('<ul><li>one</li><li>two &amp; three</li></ul>')
    expect(view?.ordered).toBe(false)
    expect(view?.items.map((item) => JSON.stringify(item.flow))).toEqual([
      JSON.stringify([{ type: 'text', text: 'one' }]),
      JSON.stringify([{ type: 'text', text: 'two & three' }]),
    ])
  })
  test('nested list attaches to its parent item', () => {
    const view = parseList(
      '<ul><li>parent<ul><li>child one</li><li>child two</li></ul></li></ul>',
    )
    expect(view?.items).toHaveLength(1)
    expect(view?.items[0]?.nested).toHaveLength(1)
    expect(view?.items[0]?.nested[0]?.items).toHaveLength(2)
  })
  test('ordered list flags ordered=true', () => {
    expect(parseList('<ol><li>a</li></ol>')?.ordered).toBe(true)
  })
  test('malformed input degrades to null, not a throw', () => {
    expect(parseList('not a list')).toBeNull()
  })
})

describe('parseTable', () => {
  test('thead rows become header cells; caption captured', () => {
    const view = parseTable(
      '<caption>Cap &amp; title</caption><thead><tr><th scope="col">H</th></tr></thead><tbody><tr><td>a</td></tr></tbody>',
    )
    expect(view?.rows).toHaveLength(2)
    expect(view?.rows[0]?.cells[0]?.header).toBe(true)
    expect(view?.rows[0]?.cells[0]?.scope).toBe('col')
    expect(view?.rows[1]?.cells[0]?.header).toBe(false)
    expect(JSON.stringify(view?.caption)).toContain('Cap & title')
  })
  test('bare tr rows all render; th marks header', () => {
    const view = parseTable(
      '<tr><th>h1</th><th>h2</th></tr><tr><td>x</td><td>y</td></tr>',
    )
    expect(view?.rows).toHaveLength(2)
    expect(view?.rows[0]?.cells.map((c) => c.header)).toEqual([true, true])
  })
  test('table with no rows returns null', () => {
    expect(parseTable('<caption>only</caption>')).toBeNull()
  })
})

describe('parseFigure', () => {
  test('img-root figure: src+alt, no caption', () => {
    const view = parseFigure('<img src="https://example.com/f.png" alt="A fig">')
    expect(view?.src).toBe('https://example.com/f.png')
    expect(view?.alt).toBe('A fig')
    expect(view?.caption).toBeNull()
  })
  test('figure with figcaption', () => {
    const view = parseFigure(
      '<figure><img src="https://example.com/f.png" alt="A fig"><figcaption>Fig. 1 — &amp; caption</figcaption></figure>',
    )
    expect(view?.src).toBe('https://example.com/f.png')
    expect(JSON.stringify(view?.caption)).toContain('Fig. 1 — & caption')
  })
  test('http img rejected, alt kept', () => {
    const view = parseFigure('<img src="ftp://example.com/f.png" alt="A fig">')
    expect(view?.src).toBeNull()
    expect(view?.alt).toBe('A fig')
  })
})

describe('parsePreParagraph', () => {
  test('pre html returns escaped source verbatim', () => {
    expect(parsePreParagraph('<pre>if (a &lt; b) { return; }</pre>')).toBe(
      'if (a < b) { return; }',
    )
  })
  test('ordinary html is not a pre paragraph', () => {
    expect(parsePreParagraph('<p>hi</p>')).toBeNull()
    expect(parsePreParagraph('plain')).toBeNull()
  })
})
