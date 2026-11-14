import { useWindowDimensions } from 'react-native'
import { layout } from './tokens'

// 3.6: 16pt gutter below 600pt, 24pt above, content capped at 640pt.
export function useContentWidth() {
  const { width } = useWindowDimensions()
  const wide = width >= layout.wideBreakpoint
  return {
    paddingHorizontal: wide ? layout.gutterWide : layout.gutter,
    maxWidth: layout.maxWidth,
  }
}
