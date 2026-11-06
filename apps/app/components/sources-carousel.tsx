import { useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { formatHost } from '../lib/format'
import { colors, fonts } from '../lib/tokens'

type SourceItem = SelectResponse['sources'][number]

type SourcesCarouselProps = {
  sources: readonly SourceItem[]
}

export function SourcesCarousel({ sources }: SourcesCarouselProps) {
  const router = useRouter()

  if (sources.length === 0) return null

  return (
    <View style={styles.container}>
      <Text style={styles.label}>SOURCES ({sources.length})</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {sources.map((source, index) => (
          <Pressable
            key={source.id}
            accessibilityRole="link"
            accessibilityLabel={`Source ${index + 1}: ${source.title}`}
            onPress={() =>
              router.push({
                pathname: '/sources',
                params: { id: source.id },
              })
            }
            style={styles.card}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{index + 1}</Text>
            </View>
            <View style={styles.meta}>
              <Text numberOfLines={1} style={styles.title}>
                {source.title}
              </Text>
              <Text numberOfLines={1} style={styles.host}>
                {formatHost(source.url)}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  label: {
    color: colors.muted,
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  scrollContent: { gap: 8, paddingRight: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    maxWidth: 200,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.wash,
  },
  badge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  badgeText: {
    color: colors.paper,
    fontFamily: fonts.mono,
    fontSize: 10,
    fontWeight: '600',
  },
  meta: { flex: 1, gap: 2 },
  title: {
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 12,
    fontWeight: '500',
  },
  host: {
    color: colors.muted,
    fontFamily: fonts.mono,
    fontSize: 10,
  },
})
