import { MathFallback } from './math-fallback'

type MathFragmentProps = {
  tex: string
  displayMode?: boolean
  accessibleLabel?: string
}

// react-native-webview ships no web target — the mono plain-TeX row is the web rendering.
export function MathFragment({ tex, accessibleLabel }: MathFragmentProps) {
  return <MathFallback tex={tex} accessibleLabel={accessibleLabel} />
}
