import { StyleSheet, Text, View } from 'react-native'
import type { DerivedBlock, DerivedStep } from '@repo/core/contracts'
import { colors, space, typeStyles } from '../../lib/tokens'
import type { Density } from '../../lib/answer-sections'
import { MathFragment } from '../math-fragment'
import { CitationChip } from './citation-chip'
import { ThereforeLine } from './therefore-line'
import { Icon } from '../ui/icon'

type DerivedBlockViewProps = {
  block: DerivedBlock
  /** design D8; 'none' renders the quiet layout — nothing is ever silently dropped */
  density: Density
  citedTotal: number
  /** resolve a citeIndex to its source title for the chip's accessible name; absent → ordinal-only label */
  titleForCitation?: (citation: number) => string | undefined
  onJumpToCitation?: (citation: number) => void
}

// Engine labels (D10): checked/failed/unchecked marks with their own accessible
// names — never CitationChip, visually or semantically. A failed step shows the
// engine's short reason when the payload carries one; it never invents one.
function StepStatusMark({ status }: { status: DerivedStep['status'] }) {
  if (status === 'checked') {
    return (
      <Icon
        name="check"
        size={16}
        color={colors.verified}
        accessibilityLabel="checked step"
      />
    )
  }
  if (status === 'failed') {
    return (
      <Icon
        name="error"
        size={16}
        color={colors.error}
        accessibilityLabel="failed step"
      />
    )
  }
  return (
    <View
      accessible
      importantForAccessibility="yes"
      accessibilityRole="image"
      accessibilityLabel="unchecked step"
      style={styles.uncheckedMark}
    />
  )
}

export function DerivedBlockView({
  block,
  density,
  citedTotal,
  titleForCitation,
  onJumpToCitation,
}: DerivedBlockViewProps) {
  const numbered = density === 'complex'
  const isComputed = block.class === 'computed'
  const checkedCount = block.steps.filter(
    (step) => step.status === 'checked',
  ).length

  const body = (
    <>
      {isComputed ? (
        <Text accessibilityRole="header" style={styles.computedLabel}>
          {block.label ?? 'COMPUTED — DERIVED, NOT FROM YOUR SOURCES'}
        </Text>
      ) : density === 'complex' ? (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Steps</Text>
          <Text
            style={styles.sectionMeta}
          >{`${checkedCount}/${block.steps.length} CHECKED`}</Text>
        </View>
      ) : null}

      {block.steps.map((step, index) => {
        const cite = step.citeIndex
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: steps are ordered by the engine; position + latex prefix is the identity
          <View key={`${index}-${step.latex.slice(0, 24)}`} style={styles.step}>
            {numbered ? (
              <Text
                style={styles.stepNumber}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {index + 1}
              </Text>
            ) : null}
            <View style={styles.stepMath}>
              <MathFragment
                tex={step.latex}
                displayMode={numbered}
                accessibleLabel={step.latex}
              />
              {step.status === 'failed' && step.detail ? (
                <Text style={styles.stepReason}>{step.detail}</Text>
              ) : null}
            </View>
            {cite && block.class !== 'computed' ? (
              <CitationChip
                citation={cite}
                total={citedTotal}
                sourceTitle={titleForCitation?.(cite)}
                onPress={() => onJumpToCitation?.(cite)}
              />
            ) : null}
            <StepStatusMark status={step.status} />
          </View>
        )
      })}

      {block.solution ? <ThereforeLine value={block.solution} /> : null}
    </>
  )

  if (isComputed) {
    // evidence-states: VoiceOver reads the label verbatim first (it is the first
    // element in reading order); no citation chrome anywhere in the panel
    return <View style={styles.computedPanel}>{body}</View>
  }
  return <View style={styles.verifiedBlock}>{body}</View>
}

const styles = StyleSheet.create({
  computedPanel: {
    backgroundColor: colors.layer,
    padding: space['12'],
    gap: space['8'],
  },
  computedLabel: { ...typeStyles.code01, color: colors.textSecondary },
  verifiedBlock: { gap: space['8'] },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: space['8'],
  },
  sectionLabel: { ...typeStyles.heading01, color: colors.textPrimary },
  sectionMeta: { ...typeStyles.code01, color: colors.textHelper },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['8'],
    minHeight: 32,
  },
  stepNumber: {
    ...typeStyles.code01,
    color: colors.textHelper,
    minWidth: 16,
    textAlign: 'right',
  },
  stepMath: { flex: 1, gap: space['2'] },
  stepReason: { ...typeStyles.label01, color: colors.textHelper },
  uncheckedMark: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    marginHorizontal: 2,
  },
})
