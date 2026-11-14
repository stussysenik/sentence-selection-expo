// Strict allowlist sanitizer for reader-render (answer-surface-v2 12B / source-page).
// One pass, block-walk lives in blocks.ts. This module only sanitizes strings.
// Rules (design D3): no script/style/iframe/form/object/embed/link/meta/base;
// no attributes outside an explicit allowlist (class/style/on* gone); a[href]
// and img[src] restricted to http/https (relative + javascript: rejected).

import sanitizeHtml from 'sanitize-html'

export const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'figure',
  'figcaption',
  'a',
  'img',
  'strong',
  'b',
  'em',
  'i',
  'sup',
  'sub',
  'u',
  'mark',
]

const HTTP_OR_HTTPS = /^https?:\/\//i

export function sanitizeMarkup(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    disallowedTagsMode: 'discard',
    nonTextTags: [
      'script',
      'style',
      'textarea',
      'option',
      'iframe',
      'object',
      'noscript',
      'head',
    ],
    allowedAttributes: {
      a: ['href', 'rel', 'target'],
      img: ['src', 'alt'],
      th: ['scope'],
    },
    allowedSchemes: ['http', 'https'],
    allowedSchemesByTag: { a: ['http', 'https'], img: ['http', 'https'] },
    allowProtocolRelative: false,
    allowedClasses: {},
    transformTags: {
      a: (_tagName: string, attribs: Record<string, string>) => {
        const href = typeof attribs.href === 'string' ? attribs.href : ''
        const out: Record<string, string> = {}
        if (HTTP_OR_HTTPS.test(href)) {
          out.href = href
          out.rel = 'noopener noreferrer nofollow'
          out.target = '_blank'
        }
        return { tagName: 'a', attribs: out }
      },
      img: (_tagName: string, attribs: Record<string, string>) => {
        const src = typeof attribs.src === 'string' ? attribs.src : ''
        const out: Record<string, string> = {}
        if (HTTP_OR_HTTPS.test(src)) {
          out.src = src
          const alt =
            typeof attribs.alt === 'string' ? attribs.alt.slice(0, 300) : ''
          if (alt) out.alt = alt
        }
        return { tagName: 'img', attribs: out }
      },
    },
  })
}

export function sanitizeToText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  })
    .replace(/\s+/g, ' ')
    .trim()
}
