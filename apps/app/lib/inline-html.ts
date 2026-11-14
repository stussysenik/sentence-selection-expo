// Minimal renderer-side parser for the sanitized block HTML the blocks
// endpoint serves (12B / reader-render). The server sanitize pass is the
// security boundary; this parser is total by construction — unknown tags are
// transparent, unknown entities survive as literal text, no input throws.
// Nothing here is a security boundary and nothing here executes input.

export type InlineNode =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'bold'; readonly children: readonly InlineNode[] }
  | { readonly type: 'italic'; readonly children: readonly InlineNode[] }
  | { readonly type: 'underline'; readonly children: readonly InlineNode[] }
  | { readonly type: 'mark'; readonly children: readonly InlineNode[] }
  | { readonly type: 'sup'; readonly children: readonly InlineNode[] }
  | { readonly type: 'sub'; readonly children: readonly InlineNode[] }
  | { readonly type: 'code'; readonly text: string }
  | {
      readonly type: 'link'
      readonly href: string
      readonly children: readonly InlineNode[]
    }
  | { readonly type: 'break' }

export type ElementNode = {
  readonly type: 'element'
  readonly tag: string
  readonly attrs: Readonly<Record<string, string>>
  children: HtmlNode[]
}
export type TextNode = { readonly type: 'text'; readonly text: string }
export type HtmlNode = ElementNode | TextNode

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '\u2026',
  mdash: '\u2014',
  ndash: '\u2013',
  laquo: '\u00AB',
  raquo: '\u00BB',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  middot: '\u00B7',
  bull: '\u2022',
  times: '\u00D7',
  divide: '\u00F7',
  plusmn: '\u00B1',
  deg: '\u00B0',
  micro: '\u00B5',
  para: '\u00B6',
  sect: '\u00A7',
  euro: '\u20AC',
  pound: '\u00A3',
  yen: '\u00A5',
  cent: '\u00A2',
  iexcl: '\u00A1',
  iquest: '\u00BF',
  prime: '\u2032',
  Prime: '\u2033',
  frac14: '\u00BC',
  frac12: '\u00BD',
  frac34: '\u00BE',
  sup1: '\u00B9',
  sup2: '\u00B2',
  sup3: '\u00B3',
  shy: '\u00AD',
}

const ENTITY_RE = /&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);?/g

export function decodeEntities(text: string): string {
  return text.replace(ENTITY_RE, (raw, body: string) => {
    if (body.startsWith('#')) {
      const isHex = body.startsWith('#x') || body.startsWith('#X')
      const code = Number.parseInt(body.slice(isHex ? 2 : 1), isHex ? 16 : 10)
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code)
      }
      return raw
    }
    return NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? raw
  })
}

const VOID_TAGS = new Set(['br', 'hr', 'img'])
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*?)?)\s*(\/?)>/g
const ATTR_RE = /([a-zA-Z-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {}
  ATTR_RE.lastIndex = 0
  for (const match of raw.matchAll(ATTR_RE)) {
    const name = match[1]?.toLowerCase()
    if (!name) continue
    out[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '')
  }
  return out
}

const HTTP_OR_HTTPS = /^https?:\/\//i

export function isSafeHttpUrl(value: string): boolean {
  return HTTP_OR_HTTPS.test(value.trim())
}

// Generic tree parse. The endpoint guarantees well-formed, sanitized HTML;
// the guards here exist so a corrupt payload degrades to flat text instead
// of an exception — the caller's fallback chain never fires from here.
export function parseHtml(html: string): HtmlNode[] {
  const root: ElementNode = {
    type: 'element',
    tag: '#root',
    attrs: {},
    children: [],
  }
  const stack: ElementNode[] = [root]
  let cursor = 0
  TAG_RE.lastIndex = 0
  for (const match of html.matchAll(TAG_RE)) {
    const index = match.index ?? 0
    if (index > cursor) {
      stack[stack.length - 1]?.children.push({
        type: 'text',
        text: html.slice(cursor, index),
      })
    }
    const isClose = match[1] === '/'
    const tag = (match[2] ?? '').toLowerCase()
    if (isClose) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i]?.tag === tag) {
          stack.length = i
          break
        }
      }
      cursor = index + match[0].length
      continue
    }
    const attrs = parseAttrs(match[3] ?? '')
    const element: ElementNode = { type: 'element', tag, attrs, children: [] }
    stack[stack.length - 1]?.children.push(element)
    const selfClosing = match[4] === '/' || VOID_TAGS.has(tag)
    if (!selfClosing) stack.push(element)
    cursor = index + match[0].length
  }
  if (cursor < html.length) {
    stack[stack.length - 1]?.children.push({
      type: 'text',
      text: html.slice(cursor),
    })
  }
  return [...root.children]
}

function collectText(nodes: readonly HtmlNode[]): string {
  let out = ''
  for (const node of nodes) {
    if (node.type === 'text') out += node.text
    else out += collectText(node.children)
  }
  return decodeEntities(out)
}

const BLOCKISH = new Set([
  'p',
  'div',
  'ul',
  'ol',
  'li',
  'blockquote',
  'section',
  'article',
  'aside',
  'header',
  'footer',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'caption',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
])

// Flow mapping: everything unexpected degrades toward readable text rather
// than disappearing. Script-ish subtrees are dropped outright (defense in
// depth — the sanitizer already removes them).
export function toFlow(nodes: readonly HtmlNode[]): InlineNode[] {
  const out: InlineNode[] = []
  const pushBreakIfOpen = () => {
    const last = out[out.length - 1]
    if (out.length > 0 && last?.type !== 'break') out.push({ type: 'break' })
  }
  for (const node of nodes) {
    if (node.type === 'text') {
      const decoded = decodeEntities(node.text).replace(/\s+/g, ' ')
      if (decoded.length > 0) out.push({ type: 'text', text: decoded })
      continue
    }
    const { tag, attrs, children } = node
    switch (tag) {
      case 'script':
      case 'style':
      case 'iframe':
      case 'object':
      case 'embed':
        continue
      case 'br':
        out.push({ type: 'break' })
        continue
      case 'hr':
        pushBreakIfOpen()
        continue
      case 'a': {
        const childFlow = toFlow(children)
        const href = attrs.href ?? ''
        if (href && isSafeHttpUrl(href)) {
          out.push({ type: 'link', href, children: childFlow })
        } else {
          out.push(...childFlow)
        }
        continue
      }
      case 'strong':
      case 'b':
        out.push({ type: 'bold', children: toFlow(children) })
        continue
      case 'em':
      case 'i':
        out.push({ type: 'italic', children: toFlow(children) })
        continue
      case 'u':
        out.push({ type: 'underline', children: toFlow(children) })
        continue
      case 'mark':
        out.push({ type: 'mark', children: toFlow(children) })
        continue
      case 'sup':
        out.push({ type: 'sup', children: toFlow(children) })
        continue
      case 'sub':
        out.push({ type: 'sub', children: toFlow(children) })
        continue
      case 'code':
      case 'pre':
        // verbatim: subtree text, decoded, never re-parsed as markup
        out.push({ type: 'code', text: collectText(children) })
        continue
      case 'li':
        pushBreakIfOpen()
        out.push({ type: 'text', text: '• ' })
        out.push(...toFlow(children))
        out.push({ type: 'break' })
        continue
      default:
        if (BLOCKISH.has(tag)) pushBreakIfOpen()
        out.push(...toFlow(children))
        if (BLOCKISH.has(tag)) pushBreakIfOpen()
    }
  }
  return collapseBreaks(out)
}

function collapseBreaks(nodes: readonly InlineNode[]): InlineNode[] {
  const out: InlineNode[] = []
  for (const node of nodes) {
    const last = out[out.length - 1]
    if (node.type === 'break' && last?.type === 'break') continue
    out.push(node)
  }
  while (out[0]?.type === 'break') out.shift()
  while (out[out.length - 1]?.type === 'break') out.pop()
  return out
}

// Table payload: the block html is the CHILDREN of <table> (thead/tbody/
// tfoot/tr or bare tr). Bare tr with th cells is treated as a header row.
export type TableCell = {
  readonly flow: readonly InlineNode[]
  readonly header: boolean
  readonly scope: string | null
}
export type TableRow = { readonly cells: readonly TableCell[] }
export type TableView = {
  readonly caption: readonly InlineNode[] | null
  readonly rows: readonly TableRow[]
}

export function parseTable(html: string): TableView | null {
  const nodes = parseHtml(html)
  let caption: InlineNode[] | null = null
  const rows: TableRow[] = []
  const rowFrom = (tr: ElementNode): TableRow | null => {
    const cells: TableCell[] = []
    for (const child of tr.children) {
      if (child.type !== 'element') continue
      if (child.tag !== 'td' && child.tag !== 'th') continue
      const scope = child.attrs.scope?.trim().toLowerCase() ?? null
      cells.push({
        flow: toFlow(child.children),
        header: child.tag === 'th',
        scope:
          scope === 'col' ||
          scope === 'row' ||
          scope === 'colgroup' ||
          scope === 'rowgroup'
            ? scope
            : null,
      })
    }
    return cells.length > 0 ? { cells } : null
  }
  const walk = (node: HtmlNode) => {
    if (node.type !== 'element') return
    if (node.tag === 'caption') {
      caption = toFlow(node.children)
      return
    }
    if (node.tag === 'tr') {
      const row = rowFrom(node)
      if (row) rows.push(row)
      return
    }
    for (const child of node.children) walk(child)
  }
  for (const node of nodes) walk(node)
  return rows.length > 0 ? { caption, rows } : null
}

// List payload: the block html is the full <ul>/<ol> element.
export type ListItem = {
  readonly flow: readonly InlineNode[]
  readonly nested: readonly ListView[]
}
export type ListView = {
  readonly ordered: boolean
  readonly items: readonly ListItem[]
}

export function parseList(html: string): ListView | null {
  const nodes = parseHtml(html)
  const root = nodes.find(
    (node): node is ElementNode =>
      node.type === 'element' && (node.tag === 'ul' || node.tag === 'ol'),
  )
  if (!root) return null
  return listFrom(root)
}

function listFrom(root: ElementNode): ListView {
  const items: ListItem[] = []
  for (const child of root.children) {
    if (child.type !== 'element' || child.tag !== 'li') continue
    const flow: InlineNode[] = []
    const nested: ListView[] = []
    for (const liChild of child.children) {
      if (
        liChild.type === 'element' &&
        (liChild.tag === 'ul' || liChild.tag === 'ol')
      ) {
        nested.push(listFrom(liChild))
        continue
      }
      flow.push(...toFlow([liChild]))
    }
    const collapsed = collapseBreaks(flow)
    if (collapsed.length === 0 && nested.length === 0) continue
    items.push({ flow: collapsed, nested })
  }
  return { ordered: root.tag === 'ol', items }
}

// Figure payload: inner img + figcaption, or a full <img> for img-root.
// License/host are NOT derivable here — the caller threads them for the
// caption line; absent metadata is admitted as unknown by the caller.
export type FigureView = {
  readonly src: string | null
  readonly alt: string | null
  readonly caption: readonly InlineNode[] | null
}

export function parseFigure(html: string): FigureView | null {
  const nodes = parseHtml(html)
  let src: string | null = null
  let alt: string | null = null
  let caption: InlineNode[] | null = null
  const walk = (node: HtmlNode) => {
    if (node.type !== 'element') return
    if (node.tag === 'img') {
      const candidate = node.attrs.src?.trim() ?? ''
      if (candidate && isSafeHttpUrl(candidate)) src = candidate
      const altText = node.attrs.alt?.trim() ?? ''
      alt = altText.length > 0 ? decodeEntities(altText) : null
      return
    }
    if (node.tag === 'figcaption') {
      caption = toFlow(node.children)
      return
    }
    for (const child of node.children) walk(child)
  }
  for (const node of nodes) walk(node)
  return { src, alt, caption }
}

// <pre>escaped</pre> paragraphs render verbatim as mono. Returns the raw
// text or null when the block is ordinary flow content.
export function parsePreParagraph(html: string): string | null {
  const trimmed = html.trim()
  const match = /^<pre>([\s\S]*)<\/pre>$/i.exec(trimmed)
  if (!match) return null
  return decodeEntities(match[1] ?? '')
}
