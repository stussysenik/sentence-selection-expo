import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react'
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { colors, fonts, typeStyles } from '../../lib/tokens'
import { allocateToastId } from '../../lib/toast-id'
import { scrubUrlish } from '../../lib/toast-text'
import { Icon } from './icon'

export type ToastTone = 'success' | 'error'

export type ToastOptions = {
  readonly title: string
  readonly subtitle?: string
  readonly tone?: ToastTone
  readonly actionLabel?: string
  readonly onAction?: () => void
}

type QueuedToast = ToastOptions & { id: number }

const ToastContext = createContext<((options: ToastOptions) => void) | null>(null)

export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast must be used within ToastProvider.')
  return show
}

const AUTO_DISMISS_MS = 4000

export function ToastProvider({ children }: PropsWithChildren) {
  const [queue, setQueue] = useState<QueuedToast[]>([])
  const visible = queue[0] ?? null

  const show = useCallback((options: ToastOptions) => {
    const title = scrubUrlish(options.title)
    const subtitle = options.subtitle ? scrubUrlish(options.subtitle) : ''
    const id = allocateToastId()
    setQueue((current) => [
      ...current,
      { ...options, title, subtitle: subtitle || undefined, id },
    ])
    // Android speaks the live region; iOS has no live-region support.
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(
        subtitle ? `${title}. ${subtitle}` : title,
      )
    }
  }, [])

  useEffect(() => {
    if (!visible || visible.tone === 'error') return
    const timer = setTimeout(
      () => setQueue((current) => current.slice(1)),
      AUTO_DISMISS_MS,
    )
    return () => clearTimeout(timer)
  }, [visible])

  const dismiss = useCallback(() => setQueue((current) => current.slice(1)), [])

  const isError = visible?.tone === 'error'

  return (
    <ToastContext.Provider value={show}>
      {children}
      {visible ? (
        <View
          pointerEvents="box-none"
          style={styles.anchor}
          accessibilityLiveRegion={isError ? 'assertive' : 'polite'}
        >
          <View
            style={[
              styles.toast,
              isError ? styles.toastError : styles.toastSuccess,
            ]}
          >
            <Icon
              name={isError ? 'error' : 'check'}
              size={20}
              color={isError ? colors.error : colors.verified}
            />
            <View style={styles.body}>
              <Text style={styles.title}>{visible.title}</Text>
              {visible.subtitle ? (
                <Text style={styles.subtitle}>{visible.subtitle}</Text>
              ) : null}
            </View>
            {visible.actionLabel ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible.actionLabel}
                hitSlop={8}
                onPress={() => {
                  visible.onAction?.()
                  dismiss()
                }}
                style={styles.action}
              >
                <Text style={styles.actionLabel}>
                  {visible.actionLabel.toUpperCase()}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss"
              hitSlop={8}
              onPress={dismiss}
              style={styles.close}
            >
              <Text style={styles.closeLabel}>×</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  )
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    zIndex: 100,
    elevation: 12,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderLeftWidth: 3,
    backgroundColor: colors.layer,
    borderColor: colors.layer,
  },
  toastSuccess: { borderLeftColor: colors.verified },
  toastError: { borderLeftColor: colors.error },
  body: { flex: 1, minWidth: 0, gap: 2 },
  title: {
    ...typeStyles.label01,
    fontFamily: fonts.sans.semibold,
    color: colors.textPrimary,
  },
  subtitle: { ...typeStyles.code01, color: colors.textHelper },
  action: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 8 },
  actionLabel: {
    ...typeStyles.heading01,
    color: colors.action,
  },
  close: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: { ...typeStyles.heading01, color: colors.textHelper },
})
