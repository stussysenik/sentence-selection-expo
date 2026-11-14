import { useEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'
import { colors, motion } from '../../lib/tokens'
import { useReducedMotion } from '../../lib/use-reduced-motion'
import { Icon } from './icon'

// One chevron, one rotation, Reduce Motion respected everywhere it appears.
export function Chevron({
  expanded,
  color,
}: {
  expanded: boolean
  color?: string
}) {
  const reducedMotion = useReducedMotion()
  const progress = useRef(new Animated.Value(expanded ? 1 : 0)).current

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(expanded ? 1 : 0)
      return
    }
    Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: motion.moderate01,
      easing: Easing.bezier(...motion.easing),
      useNativeDriver: true,
    }).start()
  }, [expanded, reducedMotion, progress])

  const rotation = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  })

  return (
    <Animated.View style={[{ transform: [{ rotate: rotation }] }]}>
      <Icon name="chevron" size={16} color={color ?? colors.textSecondary} />
    </Animated.View>
  )
}
