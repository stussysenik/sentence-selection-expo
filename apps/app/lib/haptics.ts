import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

const supported = Platform.OS === 'ios' || Platform.OS === 'android'

const fire = (run: () => Promise<void>) => {
  if (!supported) return
  run().catch(() => undefined)
}

export const haptics = {
  send: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  completion: () =>
    fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () =>
    fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  copy: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
}
