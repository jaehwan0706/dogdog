import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LegalBlock, LegalDocument } from '../../legal/types';
import { colors, radius, spacing, typography } from '../../theme';

// 약관·안내 문서 본문. 앱 화면(LegalDocumentScreen)과 웹 주소(/privacy 등)가 함께 쓴다.
export function LegalDocumentView({ document }: { document: LegalDocument }) {
  return (
    <View style={styles.body}>
      {document.meta ? <Text style={styles.meta}>{document.meta}</Text> : null}
      {document.blocks.map((block, index) => <Block key={index} block={block} />)}
    </View>
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case 'h2':
      return <Text accessibilityRole="header" style={styles.h2}>{block.text}</Text>;
    case 'h3':
      return <Text accessibilityRole="header" style={styles.h3}>{block.text}</Text>;
    case 'p':
      return <RichText style={styles.p} text={block.text} />;
    case 'note':
      return <RichText style={styles.note} text={block.text} />;
    case 'ul':
    case 'ol':
      return (
        <View style={styles.list}>
          {block.items.map((item, index) => (
            <View key={index} style={styles.listItem}>
              <Text style={styles.marker}>{block.type === 'ol' ? `${index + 1}.` : '•'}</Text>
              <RichText style={[styles.p, styles.listText]} text={item} />
            </View>
          ))}
        </View>
      );
    case 'table':
      // 좁은 화면에서 표가 잘리지 않도록 한 줄을 카드 하나로: 첫 칸이 제목, 나머지는 "머리글: 값"
      return (
        <View style={styles.list}>
          {block.rows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.card}>
              <RichText style={styles.cardTitle} text={row[0]} />
              {row.slice(1).map((cell, cellIndex) => (
                <View key={cellIndex} style={styles.cardRow}>
                  <Text style={styles.cardLabel}>{block.head[cellIndex + 1]}</Text>
                  <RichText style={[styles.p, styles.cardValue]} text={cell} />
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

// "**굵게**" 부분만 굵은 글씨로 보여준다
function RichText({ text, style }: { text: string; style: object | object[] }) {
  const parts = text.split('**');
  return (
    <Text style={style}>
      {parts.map((part, index) => (
        <Fragment key={index}>{index % 2 === 1 ? <Text style={styles.bold}>{part}</Text> : part}</Fragment>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  // 넓은 화면(웹)에서도 제목과 같은 왼쪽 줄에 맞추고, 한 줄이 너무 길어지지 않게 폭만 제한
  body: { gap: spacing.md, maxWidth: 720, width: '100%' },
  meta: { ...typography.label, color: colors.inkSoft },
  h2: { ...typography.heading, color: colors.ink, marginTop: spacing.lg },
  h3: { ...typography.body, color: colors.ink, fontWeight: '700', marginTop: spacing.sm },
  p: { ...typography.body, color: colors.ink },
  note: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  bold: { fontWeight: '700' },
  list: { gap: spacing.sm },
  listItem: { flexDirection: 'row', gap: spacing.sm },
  marker: { ...typography.body, color: colors.inkSoft, minWidth: 18 },
  listText: { flex: 1 },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.xs, padding: spacing.lg },
  cardTitle: { ...typography.body, color: colors.ink, fontWeight: '700' },
  cardRow: { gap: 2 },
  cardLabel: { ...typography.label, color: colors.inkSoft },
  cardValue: { color: colors.ink },
});
