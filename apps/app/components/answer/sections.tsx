import { StyleSheet, Text, View } from 'react-native'
import type { SelectResponse } from '@repo/core/contracts'
import { colors, space, typeStyles } from '../../lib/tokens'
import { densityOf, sectionRows } from '../../lib/answer-sections'
import { CitationChip } from './citation-chip'
import { DerivedBlockView } from './derived-block'

type AnswerSectionsProps = {
  response: SelectResponse
  activeCitation: number | null
  citedTotal: number
  onJumpToCitation: (citation: number) => void
}

// v2 skeleton (answer B — sections): one labeled section per decomposed
// sub-question, in decompose (results[]) order. Sentences render byte-identical
// to the selection — no normalization, no smart quotes (contract 4.3).
export function AnswerSections({
  response,
  activeCitation,
  citedTotal,
  onJumpToCitation,
}: AnswerSectionsProps) {
  const rows = sectionRows(response)
  const density = densityOf(response)
  const titleByCitation = new Map<number, string>()
  for (const result of response.results) {
    if (result.status === 'selected') {
      titleByCitation.set(result.selection.citation, result.selection.sourceTitle)
    }
  }

  return (
    <View style={styles.container}>
      {rows.map((row, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: decompose order is the identity; prompt is not unique across sub-questions
          key={`${index}-${row.prompt.slice(0, 32)}`}
          style={[styles.section, index > 0 && styles.sectionRuled]}
        >
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel} accessibilityRole="header">
              {row.prompt}
            </Text>
            <Text
              style={styles.sectionMeta}
            >{`${row.selected}/${row.candidates}`}</Text>
          </View>
          {row.selected === 1 && row.sentence !== undefined ? (
            <Text style={styles.sentence}>
              {row.sentence}{' '}
              <CitationChip
                citation={row.citation ?? 0}
                total={citedTotal}
                sourceTitle={row.sourceTitle}
                active={row.citation === activeCitation}
                onPress={() =>
                  row.citation !== undefined && onJumpToCitation(row.citation)
                }
              />
            </Text>
          ) : (
            // a sub-question whose candidates all failed the gates; never a synthesized sentence
            <Text style={styles.empty}>Not in your sources.</Text>
          )}
        </View>
      ))}

      {response.derived?.map((block, index) => (
        <DerivedBlockView
          // biome-ignore lint/suspicious/noArrayIndexKey: derived blocks carry no id; position in derived[] is stable for a render
          key={`${index}-${block.class}-${block.steps.length}`}
          block={block}
          density={density}
          citedTotal={citedTotal}
          titleForCitation={(citation) => titleByCitation.get(citation)}
          onJumpToCitation={onJumpToCitation}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: space['16'] },
  section: { gap: space['8'], paddingTop: space['4'] },
  sectionRuled: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: space['12'],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space['12'],
  },
  sectionLabel: { ...typeStyles.heading01, color: colors.textPrimary, flex: 1 },
  sectionMeta: { ...typeStyles.code01, color: colors.textHelper },
  sentence: { ...typeStyles.bodyCompact01, color: colors.textPrimary },
  empty: { ...typeStyles.body01, color: colors.textPlaceholder },
})
