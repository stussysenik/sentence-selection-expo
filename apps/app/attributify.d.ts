import type {} from 'react-native'

declare module 'react-native' {
  interface ViewProps {
    flex?: string | number
    row?: boolean | string
    p?: string | number
    px?: string | number
    py?: string | number
    pt?: string | number
    pb?: string | number
    gap?: string | number
    items?: string
    justify?: string
    bg?: string
    w?: string | number
    h?: string | number
  }

  interface TextProps {
    text?: string
    color?: string
    font?: string
    leading?: string
    tracking?: string
  }

  interface PressableProps {
    flex?: string | number
    row?: boolean | string
    p?: string | number
    px?: string | number
    py?: string | number
    gap?: string | number
    items?: string
    justify?: string
    bg?: string
  }
}
