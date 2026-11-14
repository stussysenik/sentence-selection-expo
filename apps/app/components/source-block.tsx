import { useState } from 'react'
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  parseFigure,
  parseList,
  parsePreParagraph,
  parseTable,
  toFlow,
  parseHtml,
  type InlineNode,
  type ListView,
  type TableView,
} from '../lib/inline-html'
import type { SourceBlock } from '../lib/source-blocks'
import { colors, fonts, radii, space, typeStyles } from '../lib/tokens'

// Block renderers for the 12B reader-render. All parsing happens here at a
// single boundary (each block's view-model is computed once per render);
// parse functions are total and additionally guarded so one corrupt block
// renders its sanitized plain text and never takes down the page.

const COMPOSITE = (prefix: string, index: number) => `${prefix}-${index}`

export function Inline({ nodes }: { nodes: readonly InlineNode[] }) {
  return (
    <>
      {nodes.map((node, index) => {
        const key = COMPOSITE(node.type, index)
        switch (node.type) {
          case 'text':
            return node.text
          case 'bold':
            return (
              <Text key={key} style={styles.bold}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'italic':
            return (
              <Text key={key} style={styles.italic}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'underline':
            return (
              <Text key={key} style={styles.underline}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'mark':
            return (
              <Text key={key} style={styles.mark}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'sup':
            return (
              <Text key={key} style={styles.sup}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'sub':
            return (
              <Text key={key} style={styles.sub}>
                <Inline nodes={node.children} />
              </Text>
            )
          case 'code':
            return (
              <Text key={key} style={styles.code}>
                {node.text}
              </Text>
            )
          case 'link':
            return (
              <Text
                key={key}
                accessibilityRole="link"
                accessibilityLabel={
                  node.children.map(inlineText).join('').trim() || node.href
                }
                onPress={() => void Linking.openURL(node.href)}
                style={styles.link}
              >
                <Inline nodes={node.children} />
              </Text>
            )
          case 'break':
            return '\n'
          default:
            return null
        }
      })}
    </>
  )
}

function inlineText(node: InlineNode): string {
  switch (node.type) {
    case 'text':
      return node.text
    case 'code':
      return node.text
    case 'break':
      return ' '
    default:
      return node.children.map(inlineText).join('')
  }
}

function flowOrFallback(block: SourceBlock) {
  try {
    return { flow: toFlow(parseHtml(block.html)), raw: null as string | null }
  } catch {
    return { flow: null, raw: block.text }
  }
}

function HeadingBlock({ block }: { block: SourceBlock }) {
  const vm = flowOrFallback(block)
  const level = block.level ?? 2
  const style = level <= 1 ? styles.h1 : level === 2 ? styles.h2 : styles.h3
  return (
    <Text accessibilityRole="header" style={[styles.heading, style]}>
      {vm.flow ? <Inline nodes={vm.flow} /> : (vm.raw ?? '')}
    </Text>
  )
}

function ParagraphBlock({ block }: { block: SourceBlock }) {
  const pre = parsePreParagraph(block.html)
  if (pre !== null) {
    return (
      <View style={styles.preBox}>
        <Text style={styles.pre}>{pre}</Text>
      </View>
    )
  }
  const vm = flowOrFallback(block)
  return (
    <Text style={styles.body}>
      {vm.flow ? <Inline nodes={vm.flow} /> : (vm.raw ?? '')}
    </Text>
  )
}

function ListBlock({ view }: { view: ListView }) {
  return (
    <View style={styles.list}>
      {view.items.map((item, index) => {
        const marker = view.ordered ? `${index + 1}.` : '•'
        return (
          <View key={COMPOSITE('li', index)} style={styles.listItem}>
            <Text style={styles.listMarker}>{marker}</Text>
            <View style={styles.listBody}>
              <Text style={styles.body}>
                <Inline nodes={item.flow} />
              </Text>
              {item.nested.map((nested, nestedIndex) => (
                <ListBlock key={COMPOSITE('nested', nestedIndex)} view={nested} />
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}

function TableBlock({ view }: { view: TableView }) {
  return (
    <View style={styles.tableWrap}>
      {view.caption ? (
        <Text style={styles.caption}>
          <Inline nodes={view.caption} />
        </Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {view.rows.map((row, rowIndex) => (
            <View
              key={COMPOSITE('tr', rowIndex)}
              style={[styles.row, rowIndex > 0 && styles.rowBorder]}
            >
              {row.cells.map((cell, cellIndex) => (
                <View key={COMPOSITE('cell', cellIndex)} style={styles.cell}>
                  <Text style={cell.header ? styles.cellHeader : styles.body}>
                    <Inline nodes={cell.flow} />
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

function FigureBlock({
  block,
  figureNumber,
  host,
}: {
  block: SourceBlock
  figureNumber: number
  host: string
}) {
  const view = parseFigure(block.html)
  const [imageFailed, setImageFailed] = useState(false)
  const label = view?.alt ?? `Figure ${figureNumber}`
  return (
    <View style={styles.figure}>
      {view?.src && !imageFailed ? (
        <Image
          accessibilityRole="image"
          accessibilityLabel={label}
          source={{ uri: view.src }}
          onError={() => setImageFailed(true)}
          style={styles.figureImage}
          resizeMode="contain"
        />
      ) : (
        <View
          style={styles.figureUnavailable}
          accessibilityRole="image"
          accessibilityLabel={`${label} — image unavailable`}
        >
          <Text style={styles.figureUnavailableText}>Image unavailable</Text>
        </View>
      )}
      {/* 05A: mono caption carrying provenance — license unknown is admitted, never invented */}
      <Text style={styles.figureProvenance}>
        {`FIGURE ${figureNumber} · ${host.toUpperCase()} · license unknown`}
      </Text>
      {view?.caption && view.caption.length > 0 ? (
        <Text style={styles.body}>
          <Inline nodes={view.caption} />
        </Text>
      ) : null}
    </View>
  )
}

export function SourceBlockView({
  block,
  figureNumber,
  host,
}: {
  block: SourceBlock
  figureNumber: number
  host: string
}) {
  try {
    switch (block.kind) {
      case 'heading':
        return <HeadingBlock block={block} />
      case 'paragraph':
        return <ParagraphBlock block={block} />
      case 'list': {
        const view = safeParse(() => parseList(block.html))
        if (!view || view.items.length === 0) return <RawText block={block} />
        return <ListBlock view={view} />
      }
      case 'table': {
        const view = safeParse(() => parseTable(block.html))
        if (!view) return <RawText block={block} />
        return <TableBlock view={view} />
      }
      case 'figure':
        return <FigureBlock block={block} figureNumber={figureNumber} host={host} />
    }
  } catch {
    return <RawText block={block} />
  }
}

function RawText({ block }: { block: SourceBlock }) {
  return <Text style={styles.body}>{block.text}</Text>
}

function safeParse<T>(fn: () => T | null): T | null {
  try {
    return fn()
  } catch {
    return null
  }
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary },
  h1: typeStyles.heading03,
  h2: { ...typeStyles.body02, fontFamily: fonts.sans.semibold },
  h3: typeStyles.heading01,
  body: { ...typeStyles.body02, color: colors.textPrimary },
  bold: { fontFamily: fonts.sans.semibold },
  italic: { fontFamily: fonts.sans.italic },
  underline: { textDecorationLine: 'underline' },
  mark: { backgroundColor: `${colors.warning}55` },
  sup: { fontSize: 12, lineHeight: 24 },
  sub: { fontSize: 12, lineHeight: 24 },
  code: {
    ...typeStyles.code02,
    backgroundColor: colors.layer,
    color: colors.textPrimary,
  },
  link: { color: colors.action, textDecorationLine: 'underline' },
  preBox: {
    backgroundColor: colors.layer,
    borderRadius: radii.none,
    padding: space['12'],
  },
  pre: { ...typeStyles.code01, color: colors.textPrimary },
  list: { gap: space['4'] },
  listItem: { flexDirection: 'row', gap: space['8'] },
  listMarker: { ...typeStyles.body02, color: colors.textHelper, minWidth: 16 },
  listBody: { flex: 1, gap: space['4'] },
  tableWrap: { gap: space['8'] },
  caption: { ...typeStyles.code01, color: colors.textHelper },
  row: { flexDirection: 'row' },
  rowBorder: {
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
  },
  cell: {
    minWidth: 92,
    maxWidth: 260,
    paddingVertical: space['8'],
    paddingHorizontal: space['12'],
    borderLeftWidth: 1,
    borderColor: colors.borderSubtle,
  },
  cellHeader: { ...typeStyles.heading01, color: colors.textPrimary },
  figure: { gap: space['8'] },
  figureImage: { width: '100%', height: 180 },
  figureUnavailable: {
    height: 120,
    backgroundColor: colors.layer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  figureUnavailableText: { ...typeStyles.code01, color: colors.textHelper },
  figureProvenance: {
    ...typeStyles.code01,
    color: colors.textHelper,
    textTransform: 'uppercase',
  },
})
