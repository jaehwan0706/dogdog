import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';

export type CalendarPeriod = 'year' | 'month';
export const MIN_HEALTH_YEAR = 1900;
const PAGE_SIZE = 12;

type Props = {
  period: CalendarPeriod;
  month: Date;
  today: Date;
  onClose: () => void;
  onSelect: (year: number, monthIndex: number) => void;
};

export function HealthCalendarPeriodPicker({ period, month, today, onClose, onSelect }: Props) {
  const currentYear = today.getFullYear();
  const selectedYear = month.getFullYear();
  const selectedMonth = month.getMonth();
  const [pageEnd, setPageEnd] = useState(() => currentYear - Math.floor((currentYear - selectedYear) / PAGE_SIZE) * PAGE_SIZE);
  const pageStart = Math.max(MIN_HEALTH_YEAR, pageEnd - PAGE_SIZE + 1);
  const isYear = period === 'year';
  const values = isYear
    ? Array.from({ length: pageEnd - pageStart + 1 }, (_, index) => pageEnd - index)
    : Array.from({ length: 12 }, (_, index) => index);

  const select = (value: number) => {
    const year = isYear ? value : selectedYear;
    const monthIndex = isYear ? (year === currentYear ? Math.min(selectedMonth, today.getMonth()) : selectedMonth) : value;
    onSelect(year, monthIndex);
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="선택 창 닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={styles.panel}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{isYear ? '연도 선택' : '월 선택'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={styles.iconButton}><Ionicons name="close-outline" size={24} color={colors.inkSoft} /></Pressable>
          </View>
          {isYear ? (
            <View style={styles.pageRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="이전 연도 범위" disabled={pageStart <= MIN_HEALTH_YEAR} onPress={() => setPageEnd(value => value - PAGE_SIZE)} style={styles.iconButton}><Ionicons name="chevron-back" size={19} color={pageStart <= MIN_HEALTH_YEAR ? colors.line : colors.inkSoft} /></Pressable>
              <Text style={styles.pageTitle}>{pageStart} – {pageEnd}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="다음 연도 범위" disabled={pageEnd >= currentYear} onPress={() => setPageEnd(value => value + PAGE_SIZE)} style={styles.iconButton}><Ionicons name="chevron-forward" size={19} color={pageEnd >= currentYear ? colors.line : colors.inkSoft} /></Pressable>
            </View>
          ) : <Text style={styles.monthContext}>{selectedYear}년</Text>}
          <View style={styles.grid}>
            {values.map(value => {
              const selected = value === (isYear ? selectedYear : selectedMonth);
              const disabled = !isYear && selectedYear === currentYear && value > today.getMonth();
              const label = isYear ? `${value}년` : `${value + 1}월`;
              return (
                <View key={value} style={styles.cell}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${label} 선택`} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => select(value)} style={({ pressed }) => [styles.option, selected && styles.selected, disabled && styles.disabled, pressed && styles.pressed]}>
                    <Text style={[styles.optionText, selected && styles.selectedText, disabled && styles.disabledText]}>{label}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
          <Pressable accessibilityRole="button" onPress={() => onSelect(currentYear, today.getMonth())} style={styles.current}><Ionicons name="calendar-outline" size={17} color={colors.orange} /><Text style={styles.currentLabel}>이번 달로 이동</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(46, 41, 37, 0.40)', padding: spacing.lg },
  panel: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.heading, color: colors.ink },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.ivorySoft, borderRadius: radius.md },
  pageTitle: { ...typography.label, color: colors.inkSoft, fontVariant: ['tabular-nums'] },
  monthContext: { ...typography.label, color: colors.inkSoft, textAlign: 'center', paddingVertical: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: '33.3333%', padding: spacing.xs },
  option: { minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ivory, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md },
  optionText: { ...typography.body, color: colors.ink, fontWeight: '600' },
  selected: { backgroundColor: colors.orange, borderColor: colors.orange },
  selectedText: { color: colors.white, fontWeight: '700' },
  disabled: { opacity: 0.45 },
  disabledText: { color: colors.inkFaint },
  pressed: { opacity: 0.7 },
  current: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  currentLabel: { ...typography.label, color: colors.orange, fontWeight: '700' },
});
