import type { ReactNode } from 'react'
import { Circle, Path, Svg } from 'react-native-svg'

export type IconName =
  | 'menu'
  | 'back'
  | 'chevron'
  | 'arrow-right'
  | 'check'
  | 'error'
  | 'dash'
  | 'send-up'
  | 'copy'

type IconProps = {
  name: IconName
  color: string
  size?: number
  accessibilityLabel?: string
}

// Carbon icon grids (16 list/inline, 20 masthead/send): 1.5pt stroke, square caps.
const STROKE = {
  strokeWidth: 1.5,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'round' as const,
}

const GEOMETRY: Record<
  IconName,
  { grid: 16 | 20; draw: (color: string) => ReactNode }
> = {
  menu: {
    grid: 20,
    draw: (color) => (
      <Path d="M4 6h12 M4 10h12 M4 14h12" stroke={color} {...STROKE} fill="none" />
    ),
  },
  back: {
    grid: 20,
    draw: (color) => (
      <Path d="m12.5 4-6.5 6 6.5 6" stroke={color} {...STROKE} fill="none" />
    ),
  },
  chevron: {
    grid: 16,
    draw: (color) => (
      <Path d="m3 6 5 5 5-5" stroke={color} {...STROKE} fill="none" />
    ),
  },
  'arrow-right': {
    grid: 16,
    draw: (color) => (
      <Path d="M2 8h12 M9 3l5 5-5 5" stroke={color} {...STROKE} fill="none" />
    ),
  },
  check: {
    grid: 16,
    draw: (color) => (
      <Path d="m3 9 4 4 6-9" stroke={color} {...STROKE} fill="none" />
    ),
  },
  error: {
    grid: 16,
    draw: (color) => (
      <>
        <Circle cx={8} cy={8} r={6.5} stroke={color} {...STROKE} fill="none" />
        <Path d="M8 4.5V9 M8 11h.01" stroke={color} {...STROKE} fill="none" />
      </>
    ),
  },
  dash: {
    grid: 16,
    draw: (color) => <Path d="M4 8h8" stroke={color} {...STROKE} fill="none" />,
  },
  'send-up': {
    grid: 20,
    draw: (color) => (
      <Path
        d="M10 16V4 M4.5 9.5 10 4l5.5 5.5"
        stroke={color}
        {...STROKE}
        fill="none"
      />
    ),
  },
  copy: {
    grid: 16,
    draw: (color) => (
      <Path d="M5 2h9v9 M2 5h9v9H2z" stroke={color} {...STROKE} fill="none" />
    ),
  },
}

export function Icon({ name, color, size, accessibilityLabel }: IconProps) {
  const { grid, draw } = GEOMETRY[name]
  const rendered = size ?? grid
  return (
    <Svg
      width={rendered}
      height={rendered}
      viewBox={`0 0 ${grid} ${grid}`}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
    >
      {draw(color)}
    </Svg>
  )
}
