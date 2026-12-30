import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { toDateKey } from '../utils/walkStats';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const YEARS_PER_PAGE = 12;

type Props = {
  // 'YYYY-MM-DD', 아직 고르지 않았으면 ''
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  // 고를 수 있는 범위 ('YYYY-MM-DD', 둘 다 포함)
  min: string;
  max: string;
  // 처음 열 때 연도부터 고른다 (생일처럼 몇 년 전 날짜를 고를 때)
  startWithYear?: boolean;
  clearable?: boolean;
};

const dateLabel = (value: string) => `${Number(value.slice(0, 4))}년 ${Number(value.slice(5, 7))}월 ${Number(value.slice(8, 10))}일`;

// 달력에서 날짜를 고르는 입력칸. 없는 날짜나 범위 밖 날짜는 고를 수 없다
export function DatePickerField({ value, onChange, label, placeholder, min, max, startWithYear = false, clearable = false }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <View style={styles.field}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value ? dateLabel(value) : '선택'}`} onPress={() => setOpen(true)} style={styles.fieldButton}>
          <Text style={[styles.fieldText, !value && styles.placeholder]}>{value ? dateLabel(value) : placeholder}</Text>
        </Pressable>
        {clearable && value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${label} 지우기`} onPress={() => onChange('')} style={styles.icon}>
            <Ionicons name="close-circle-outline" size={20} color={colors.inkFaint} />
          </Pressable>
        ) : (
          <Ionicons name="calendar-outline" size={20} color={colors.inkSoft} style={styles.calendarIcon} />
        )}
      </View>
      {open ? <CalendarDialog value={value} label={label} min={min} max={max} startWithYear={startWithYear} onClose={() => setOpen(false)} onSelect={(next) => { onChange(next); setOpen(false); }} /> : null}
    </>
  );
}

function CalendarDialog({ value, label, min, max, startWithYear, onClose, onSelect }: Pick<Props, 'value' | 'label' | 'min' | 'max' | 'startWithYear'> & { onClose: () => void; onSelect: (value: string) => void }) {
  const today = toDateKey(new Date());
  const initial = value || (today < min ? min : today > max ? max : today);
  const [year, setYear] = useState(Number(initial.slice(0, 4)));
  const [month, setMonth] = useState(Number(initial.slice(5, 7)));
  const [view, setView] = useState<'year' | 'month' | 'day'>(startWithYear && !value ? 'year' : 'day');
  const [minYear, maxYear] = [Number(min.slice(0, 4)), Number(max.slice(0, 4))];
  const [pageEnd, setPageEnd] = useState(() => maxYear - Math.floor((maxYear - year) / YEARS_PER_PAGE) * YEARS_PER_PAGE);

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const move = (offset: number) => {
    const next = new Date(year, month - 1 + offset, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth() + 1);
  };
  const isYear = view === 'year';
  const canGoBack = isYear ? pageEnd - YEARS_PER_PAGE >= minYear : monthKey > min.slice(0, 7);
  const canGoForward = isYear ? pageEnd < maxYear : monthKey < max.slice(0, 7);
  const go = (offset: 1 | -1) => (isYear ? setPageEnd((end) => end + offset * YEARS_PER_PAGE) : move(offset));

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const dayCount = new Date(year, month, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstWeekday + dayCount) / 7) * 7 }, (_, index) => index - firstWeekday + 1);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="선택 창 닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View accessibilityViewIsModal style={styles.panel}>
          <View style={styles.row}>
            <Text accessibilityRole="header" style={styles.title}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={styles.icon}><Ionicons name="close-outline" size={24} color={colors.inkSoft} /></Pressable>
          </View>
          <View style={styles.row}>
            {view === 'month' ? <View style={styles.icon} /> : <Arrow label={isYear ? '이전 연도' : '이전 달'} icon="chevron-back" disabled={!canGoBack} onPress={() => go(-1)} />}
            <View style={styles.period}>
              {isYear ? <Text style={styles.periodText}>연도를 골라 주세요</Text> : (
                <>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${year}년, 연도 바꾸기`} onPress={() => setView('year')} style={styles.periodButton}><Text style={styles.periodText}>{year}년</Text><Ionicons name="chevron-down" size={13} color={colors.inkSoft} /></Pressable>
                  {view === 'day' ? <Pressable accessibilityRole="button" accessibilityLabel={`${month}월, 월 바꾸기`} onPress={() => setView('month')} style={styles.periodButton}><Text style={styles.periodText}>{month}월</Text><Ionicons name="chevron-down" size={13} color={colors.inkSoft} /></Pressable> : null}
                </>
              )}
            </View>
            {view === 'month' ? <View style={styles.icon} /> : <Arrow label={isYear ? '다음 연도' : '다음 달'} icon="chevron-forward" disabled={!canGoForward} onPress={() => go(1)} />}
          </View>
          <View style={styles.grid}>
            {isYear ? Array.from({ length: YEARS_PER_PAGE }, (_, index) => pageEnd - index).filter((item) => item >= minYear).map((item) => (
              <Cell key={item} wide label={`${item}년`} selected={item === year} onPress={() => { setYear(item); setView('month'); }} />
            )) : view === 'month' ? Array.from({ length: 12 }, (_, index) => index + 1).map((item) => {
              const key = `${year}-${String(item).padStart(2, '0')}`;
              return <Cell key={item} wide label={`${item}월`} selected={item === month} disabled={key < min.slice(0, 7) || key > max.slice(0, 7)} onPress={() => { setMonth(item); setView('day'); }} />;
            }) : (
              <>
                {WEEKDAYS.map((name) => <View key={name} style={styles.dayCell}><Text style={styles.weekday}>{name}</Text></View>)}
                {cells.map((day, index) => {
                  if (day < 1 || day > dayCount) return <View key={index} style={styles.dayCell} />;
                  const key = `${monthKey}-${String(day).padStart(2, '0')}`;
                  return <Cell key={index} label={String(day)} accessibilityLabel={dateLabel(key)} selected={key === value} today={key === today} disabled={key < min || key > max} onPress={() => onSelect(key)} />;
                })}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Arrow({ label, icon, disabled, onPress }: { label: string; icon: 'chevron-back' | 'chevron-forward'; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.icon}>
      <Ionicons name={icon} size={20} color={disabled ? colors.line : colors.inkSoft} />
    </Pressable>
  );
}

function Cell({ label, accessibilityLabel, selected, today = false, wide = false, disabled = false, onPress }: { label: string; accessibilityLabel?: string; selected: boolean; today?: boolean; wide?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <View style={wide ? styles.wideCell : styles.dayCell}>
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={[styles.option, today && styles.today, selected && styles.selected]}>
        <Text style={[styles.optionText, disabled && styles.disabled, selected && styles.selectedText]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', minHeight: 50 },
  fieldButton: { flex: 1, justifyContent: 'center', minHeight: 48, paddingLeft: spacing.lg },
  fieldText: { ...typography.body, color: colors.ink },
  placeholder: { color: colors.inkFaint },
  calendarIcon: { marginRight: spacing.lg },
  icon: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  backdrop: { alignItems: 'center', backgroundColor: 'rgba(46, 41, 37, 0.40)', flex: 1, justifyContent: 'center', padding: spacing.lg },
  panel: { backgroundColor: colors.white, borderRadius: radius.xl, gap: spacing.sm, maxWidth: 360, padding: spacing.lg, width: '100%' },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  title: { ...typography.heading, color: colors.ink },
  period: { flexDirection: 'row', gap: spacing.sm },
  periodButton: { alignItems: 'center', flexDirection: 'row', gap: 2, minHeight: 44, paddingHorizontal: spacing.xs },
  periodText: { ...typography.body, color: colors.ink, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { alignItems: 'center', height: 42, justifyContent: 'center', width: `${100 / 7}%` },
  wideCell: { height: 50, justifyContent: 'center', paddingHorizontal: 3, width: `${100 / 3}%` },
  weekday: { ...typography.caption, color: colors.inkSoft },
  option: { alignItems: 'center', borderRadius: radius.md, justifyContent: 'center', minHeight: 40, minWidth: 40 },
  today: { backgroundColor: colors.orangeSoft },
  selected: { backgroundColor: colors.orange },
  optionText: { ...typography.body, color: colors.ink, fontVariant: ['tabular-nums'] },
  selectedText: { color: colors.white, fontWeight: '700' },
  disabled: { color: colors.line },
});
