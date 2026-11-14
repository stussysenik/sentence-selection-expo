import { useMemo, useState } from 'react'
import { PixelRatio, StyleSheet } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { buildFragmentHtml } from '../lib/math-fragment-html'
import { MathFallback } from './math-fallback'

type MathFragmentProps = {
  /** raw TeX — rendered at render-time only; storage stays verbatim. */
  tex: string
  displayMode?: boolean
  /** accessible name for the fragment; falls back to the raw TeX. */
  accessibleLabel?: string
}

// react-native-webview has no web implementation — the .web.tsx sibling renders the mono row.
export function MathFragment({
  tex,
  displayMode = false,
  accessibleLabel,
}: MathFragmentProps) {
  const [failed, setFailed] = useState(false)
  const [height, setHeight] = useState(44)
  const fontScale = PixelRatio.getFontScale()
  const html = useMemo(
    () => buildFragmentHtml({ tex, displayMode, fontScale }),
    [tex, displayMode, fontScale],
  )

  if (failed) {
    return <MathFallback tex={tex} accessibleLabel={accessibleLabel} />
  }

  const onMessage = (event: WebViewMessageEvent) => {
    const data = event.nativeEvent.data
    if (data === 'error') {
      setFailed(true)
      return
    }
    if (data.startsWith('size:')) {
      const next = Number.parseInt(data.slice('size:'.length), 10)
      if (Number.isFinite(next) && next > 0) setHeight(next)
    }
  }

  // One measurement mechanism for both platforms: the page posts its rendered
  // height after katex.render (and on resize). onContentSizeChange is Android-only.
  return (
    <WebView
      testID="math-fragment"
      source={{ html }}
      onMessage={onMessage}
      onError={() => setFailed(true)}
      scrollEnabled={false}
      javaScriptEnabled
      originWhitelist={['*']}
      setSupportMultipleWindows={false}
      overScrollMode="never"
      style={[styles.webView, { height }]}
    />
  )
}

const styles = StyleSheet.create({
  webView: {
    alignSelf: 'stretch',
    backgroundColor: 'transparent',
  },
})
