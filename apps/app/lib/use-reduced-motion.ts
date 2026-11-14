import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

// Phase 8.6: single source for Reduce Motion queries.
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    let mounted = true
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value)
      })
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      setReduced,
    )
    return () => {
      mounted = false
      subscription?.remove()
    }
  }, [])

  return reduced
}
