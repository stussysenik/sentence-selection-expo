import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fonts } from '../../lib/tokens'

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
  const [nextId, setNextId] = useState(1)
  const visible = queue[0] ?? null

  const show = useCallback(
    (options: ToastOptions) => {
      setQueue((current) => [...current, { ...options, id: nextId }])
      setNextId((value) => value + 1)
      AccessibilityInfo.announceForAccessibility(
        options.subtitle ? `${options.title}. ${options.subtitle}` : options.title,
      )
    },
    [nextId],
  )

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
            <Text
              style={[styles.icon, isError ? styles.iconError : styles.iconSuccess]}
            >
              {isError ? '!' : '✓'}
            </Text>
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
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderLeftWidth: 3,
    backgroundColor: colors.wash,
    borderColor: colors.wash,
  },
  toastSuccess: { borderLeftColor: '#24A148' },
  toastError: { borderLeftColor: colors.error },
  icon: { fontSize: 14, fontWeight: '700', width: 16, textAlign: 'center' },
  iconSuccess: { color: '#24A148' },
  iconError: { color: colors.error },
  body: { flex: 1, minWidth: 0, gap: 1 },
  title: { color: colors.ink, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  subtitle: { color: colors.muted, fontSize: 11, lineHeight: 14 },
  action: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 8 },
  actionLabel: {
    color: colors.blue,
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  close: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: { color: colors.muted, fontSize: 18, lineHeight: 20 },
})
