import { useWindowDimensions } from 'react-native'
import { layout } from './tokens'

// 3.6: 16pt gutter below 600pt, 24pt above; cap 450pt (owner 2026-11-14 — 70ch at body-02, 65–75ch band).
export function useContentWidth() {
  const { width } = useWindowDimensions()
  const wide = width >= layout.wideBreakpoint
  return {
    paddingHorizontal: wide ? layout.gutterWide : layout.gutter,
    maxWidth: layout.maxWidth,
  }
}
