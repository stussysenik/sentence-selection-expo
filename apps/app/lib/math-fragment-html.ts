// Pure builder for the KaTeX WebView fragment (design D1). Split from the
// component so vitest (node environment, no RNTL) can assert the contract.
// The WebView html cannot reach metro assets, so the CSS/JS/fonts ride inline
// as strings from katex-generated.ts.

import { KATEX_CSS, KATEX_JS } from './katex-generated'

export const FONT_SCALE_CAP = 1.5

export type FragmentOptions = {
  /** raw TeX, e.g. "x = \\frac{5}{3}". Never derived from storage rewrite — render-time only. */
  tex: string
  displayMode?: boolean
  /** RN PixelRatio.getFontScale(); capped at FONT_SCALE_CAP to bound WebView heights. */
  fontScale?: number
}

// JSON embedding + escaping '<' keeps a tex payload from closing the script tag.
function embedJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

export function cappedFontScale(fontScale: number): number {
  if (!Number.isFinite(fontScale) || fontScale <= 0) return 1
  return Math.min(fontScale, FONT_SCALE_CAP)
}

export function buildFragmentHtml({
  tex,
  displayMode = false,
  fontScale = 1,
}: FragmentOptions): string {
  const scale = cappedFontScale(fontScale)
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${KATEX_CSS}</style>
<style>
html,body{margin:0;padding:0;background:transparent;color:#161616;overflow:hidden}
#root{display:block;max-width:100%;overflow-x:auto;overflow-y:hidden;font-size:${16 * scale}px;line-height:1.4;padding:2px 0}
</style>
</head><body><div id="root"></div>
<script>${KATEX_JS}</script>
<script>
try {
  katex.render(${embedJson(tex)}, document.getElementById('root'), { displayMode: ${displayMode ? 'true' : 'false'}, throwOnError: true, strict: 'warn' });
  var post = function () { if (window.ReactNativeWebView) { var h = document.documentElement.scrollHeight; window.ReactNativeWebView.postMessage('size:' + h); window.ReactNativeWebView.postMessage('rendered'); } };
  post();
  window.addEventListener('resize', post);
} catch (error) {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('error');
}
</script></body></html>`
}
