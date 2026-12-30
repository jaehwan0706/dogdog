import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { healthService } from '../../api/health/healthService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { HealthReminderCard } from '../../components/dog/HealthReminderCard';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { HealthCalendarPeriodPicker, MIN_HEALTH_YEAR, type CalendarPeriod } from '../../components/dog/HealthCalendarPeriodPicker';
import { useReturnHome } from '../../hooks/useReturnHome';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { useAuthSession } from '../../store/authStore';
import { useDogs, useSelectedDog } from '../../store/dogStore';
import { healthStorage } from '../../store/healthStorage';
import { colors, radius, spacing, typography } from '../../theme';
import type { Dog } from '../../types/dog';
import { emptyHealthRecord, healthIndicators, type HealthRecord, type HealthMonth } from '../../types/health';
import { confirmAction, notify } from '../../utils/dialog';
import { dogSummary } from '../../utils/format';
import { toDateKey } from '../../utils/walkStats';

const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
const indicatorColors = { vomit: colors.danger, attention: '#B88B50', treatment: colors.info, good: colors.success };
const legends = [{ key: 'vomit', label: '구토' }, { key: 'attention', label: '컨디션 주의' }, { key: 'treatment', label: '병원/투약' }, { key: 'good', label: '양호' }] as const;

export function DogHealthScreen({ navigation, route }: ProfileScreenProps<'DogHealth'>) {
  useReturnHome(navigation, route.params?.fromHome);
  const { dogs } = useDogs();
  const userId = useAuthSession()?.user.id;
  const selectedDog = useSelectedDog();
  const dogId = route.params?.dogId ?? selectedDog?.id;
  const dog = dogs?.find(item => item.id === dogId) ?? dogs?.[0];
  const multipleDogs = (dogs?.length ?? 0) > 1;
  const addDog = () => navigation.navigate('DogEdit', {});
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [date, setDate] = useState(toDateKey(today));
  // 기기 기록을 계정으로 옮기면 달력을 다시 불러온다
  const [movedCount, setMovedCount] = useState(0);
  const changeMonth = (year: number, monthIndex: number) => {
    const next = new Date(year, monthIndex, 1);
    const latest = new Date(today.getFullYear(), today.getMonth(), 1);
    if (next > latest || next.getFullYear() < MIN_HEALTH_YEAR || next.getTime() === month.getTime()) return;
    setMonth(next);
    setDate(next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth() ? toDateKey(today) : toDateKey(next));
  };

  return (
    <Screen title="반려견 건강 관리" onBack={navigation.goBack} fillContent compact>
      {!dog || userId === undefined ? (
        <LoadState fill empty emptyText="등록된 반려견이 없어요" description="반려견 프로필을 먼저 등록해 주세요." />
      ) : (
        <View style={styles.healthContent}>
          {multipleDogs ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dogScroll} contentContainerStyle={styles.tabs}>
              {dogs?.map(item => (
                <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: item.id === dog.id }} onPress={() => navigation.setParams({ dogId: item.id })} style={[styles.dogTab, item.id === dog.id && styles.dogTabActive]}>
                  <DogAvatar dog={item} size={24} iconSize={13} />
                  <Text style={[styles.tabText, item.id === dog.id && styles.selectedText]}>{item.name}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="반려견 추가" onPress={addDog} style={styles.addTab}><Ionicons name="add" size={25} color={colors.inkSoft} /></Pressable>
            </ScrollView>
          ) : null}
          <LocalRecordsCard key={`local-${userId}-${dog.id}`} userId={userId} dog={dog} onMoved={() => setMovedCount((count) => count + 1)} />
          <MonthBody key={`${userId}-${dog.id}-${toDateKey(month)}-${movedCount}`} userId={userId} dog={dog} month={month} date={date} onDate={setDate} onMonth={changeMonth} onEdit={() => navigation.navigate('DogEdit', { dogId: dog.id })} onAdd={multipleDogs ? undefined : addDog} />
          <HealthReminderCard key={`reminder-${userId}-${dog.id}`} userId={userId} dog={dog} />
          <Text style={styles.localNotice}>건강 기록은 계정에 저장돼요. 기기를 바꿔도 같은 계정으로 로그인하면 볼 수 있고, 반려견을 삭제하거나 탈퇴하면 지워져요.</Text>
        </View>
      )}
    </Screen>
  );
}

// 예전 버전이 이 기기에만 저장한 기록이 있으면, 동의를 받고 계정으로 옮긴다. 옮기지 않으면 기기에만 남는다
function LocalRecordsCard({ userId, dog, onMoved }: { userId: number; dog: Dog; onMoved: () => void }) {
  const [records, setRecords] = useState<HealthMonth>({});
  const [moving, setMoving] = useState(false);
  const load = useCallback(() => healthStorage.loadAll(userId, dog.id).then(setRecords).catch(() => {}), [userId, dog.id]);
  useEffect(() => { load(); }, [load]);
  const count = Object.keys(records).length;
  if (count === 0) return null;

  const move = async () => {
    setMoving(true);
    try {
      await healthService.importRecords(dog.id, records);
      await healthStorage.clearDog(userId, dog.id);
      setRecords({});
      onMoved();
      notify('건강 기록을 옮겼어요', '이제 기기를 바꿔도 이어서 볼 수 있어요.');
    } catch (e) {
      notify('옮기지 못했어요', `${e instanceof Error ? e.message : ''}\n기록은 이 기기에 그대로 있어요.`);
      setMoving(false);
    }
  };

  return (
    <AppCard>
      <View style={styles.moveCard}>
        <Text style={styles.heading}>이 기기에만 있는 기록이 {count}일 있어요</Text>
        <Text style={styles.meta}>계정(서버)으로 옮기면 앱을 지우거나 기기를 바꿔도 사라지지 않아요. 옮기지 않으면 이 기기에만 남아요.</Text>
        <AppButton label={moving ? '옮기는 중…' : '계정으로 옮기기'} variant="secondary" disabled={moving} onPress={move} />
      </View>
    </AppCard>
  );
}

function MonthBody({ userId, dog, month, date, onDate, onMonth, onEdit, onAdd }: { userId: number; dog: Dog; month: Date; date: string; onDate: (date: string) => void; onMonth: (year: number, monthIndex: number) => void; onEdit: () => void; onAdd?: () => void }) {
  const { width } = useWindowDimensions();
  const smallCalendar = width < 360;
  const monthKey = toDateKey(month).slice(0, 7);
  const result = useAsyncData(async () => {
    const [saved, local] = await Promise.all([
      healthService.getMonth(dog.id, monthKey),
      healthStorage.load(userId, dog.id, monthKey).catch((): HealthMonth => ({})),
    ]);
    // 아직 옮기지 않은 기기 기록도 함께 보여준다. 같은 날짜는 계정 기록이 우선
    return { ...local, ...saved };
  }, []);
  const [saving, setSaving] = useState(false);
  const [periodPicker, setPeriodPicker] = useState<CalendarPeriod | null>(null);
  const records = result.data;
  const today = new Date();
  const todayKey = toDateKey(today);
  const atFirstMonth = month.getFullYear() === MIN_HEALTH_YEAR && month.getMonth() === 0;
  const atCurrentMonth = monthKey >= todayKey.slice(0, 7);
  const vomiting = Object.values(records ?? {}).filter(r => r.vomiting);
  const treatment = Object.values(records ?? {}).filter(r => r.treatment);
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((month.getDay() + count) / 7) * 7 }, (_, index) => index - month.getDay() + 1);

  // record 가 null 이면 그날 기록을 지운다
  const persist = async (day: string, record: HealthRecord | null) => {
    if (saving) return;
    setSaving(true);
    try {
      if (record) await healthService.save(dog.id, day, record);
      else await healthService.remove(dog.id, day);
      // 계정에 저장했거나 지운 날은 기기에 남은 예전 기록도 지운다
      await healthStorage.removeDate(userId, dog.id, day).catch(() => {});
      const next = { ...result.data };
      if (record) next[day] = record;
      else delete next[day];
      result.setData(next);
    } catch (e) {
      notify(record ? '저장하지 못했어요' : '삭제하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AppCard style={styles.profileCard}>
        <View style={styles.profileTop}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${dog.name} 프로필 수정`} onPress={onEdit} style={styles.profile}>
            <DogAvatar dog={dog} size={48} iconSize={24} />
            <View style={styles.flex}><Text style={styles.name}>{dog.name}</Text><Text style={styles.meta}>{dogSummary(dog)}</Text><Text style={styles.meta}>{dog.gender === 'MALE' ? '남아' : dog.gender === 'FEMALE' ? '여아' : '성별 미등록'}{dog.neutered === true ? ' · 중성화 완료' : dog.neutered === false ? ' · 중성화 안 함' : ''}</Text></View>
            <View style={styles.profileIcon}><Ionicons name="create-outline" color={colors.inkSoft} size={19} /></View>
          </Pressable>
          {onAdd ? <Pressable accessibilityRole="button" accessibilityLabel="반려견 추가" onPress={onAdd} style={styles.profileIconButton}><View style={styles.profileIcon}><Ionicons name="add" size={21} color={colors.inkSoft} /></View></Pressable> : null}
        </View>
        {records ? (
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>{month.getMonth() + 1}월 건강 요약</Text>
            <View style={styles.summaryMetrics}>
              <Text style={[styles.summaryValue, vomiting.length > 0 && { color: colors.danger }]}>구토 <Text style={styles.summaryNumber}>{vomiting.length}일{vomiting.length ? ` (${vomiting.reduce((n, r) => n + r.vomitCount, 0)}회)` : ''}</Text></Text>
              <View style={styles.summarySeparator} />
              <Text style={[styles.summaryValue, treatment.length > 0 && { color: colors.info }]}>병원/투약 <Text style={styles.summaryNumber}>{treatment.length}일</Text></Text>
            </View>
          </View>
        ) : null}
      </AppCard>
      {!records ? <LoadState fill loading={result.loading} error={result.error} onRetry={result.reload} /> : (
        <>
          <AppCard style={styles.calendarCard}>
            <View style={styles.monthRow}>
              <Pressable disabled={saving || atFirstMonth} accessibilityRole="button" accessibilityLabel="이전 달" accessibilityState={{ disabled: saving || atFirstMonth }} onPress={() => onMonth(month.getFullYear(), month.getMonth() - 1)} style={styles.monthButton}><View style={[styles.monthArrow, atFirstMonth && styles.monthArrowDisabled]}><Ionicons name="chevron-back" size={18} color={atFirstMonth ? colors.line : colors.inkSoft} /></View></Pressable>
              <View style={styles.monthTitleRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${month.getFullYear()}년 연도 선택`} disabled={saving} onPress={() => setPeriodPicker('year')} style={({ pressed }) => [styles.periodButton, pressed && styles.periodPressed]}>
                  <Text style={styles.monthTitle}>{month.getFullYear()}년</Text><Ionicons name="chevron-down" size={13} color={colors.inkSoft} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${month.getMonth() + 1}월 월 선택`} disabled={saving} onPress={() => setPeriodPicker('month')} style={({ pressed }) => [styles.periodButton, pressed && styles.periodPressed]}>
                  <Text style={styles.monthTitle}>{month.getMonth() + 1}월</Text><Ionicons name="chevron-down" size={13} color={colors.inkSoft} />
                </Pressable>
              </View>
              <Pressable disabled={saving || atCurrentMonth} accessibilityRole="button" accessibilityLabel="다음 달" accessibilityState={{ disabled: saving || atCurrentMonth }} onPress={() => onMonth(month.getFullYear(), month.getMonth() + 1)} style={styles.monthButton}><View style={[styles.monthArrow, atCurrentMonth && styles.monthArrowDisabled]}><Ionicons name="chevron-forward" size={18} color={atCurrentMonth ? colors.line : colors.inkSoft} /></View></Pressable>
            </View>
            <View style={styles.calendar}>
              {dayNames.map((name, index) => <View key={name} style={styles.weekCell}><Text style={[styles.weekLabel, index === 0 && { color: colors.danger }, index === 6 && { color: colors.info }]}>{name}</Text></View>)}
              {cells.map((day, index) => {
                if (day < 1 || day > count) return <View key={index} style={[styles.dayCell, smallCalendar && styles.smallDayCell]} />;
                const key = `${monthKey}-${String(day).padStart(2, '0')}`;
                const selected = key === date;
                const future = key > todayKey;
                const dots = records[key] ? healthIndicators(records[key]) : [];
                return (
                  <Pressable key={index} accessibilityRole="button" accessibilityLabel={`${key}${records[key] ? ' 기록 있음' : ''}`} accessibilityState={{ selected, disabled: future || saving }} disabled={future || saving} onPress={() => onDate(key)} style={[styles.dayCell, smallCalendar && styles.smallDayCell]}>
                    <View style={[styles.day, smallCalendar && styles.smallDay, key === todayKey && styles.today, selected && styles.daySelected]}>
                      <Text style={[styles.dayText, dots.length > 0 && styles.dayTextWithDots, future && styles.future, selected && styles.selectedText]}>{day}</Text>
                      {dots.length ? <View style={styles.dots}>{dots.map(dot => <View key={dot} style={[styles.dot, { backgroundColor: selected ? colors.white : indicatorColors[dot] }]} />)}</View> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.legend}>{legends.map(item => <View key={item.key} style={styles.legendItem}><View style={[styles.dot, { backgroundColor: indicatorColors[item.key] }]} /><Text style={styles.legendText}>{item.label}</Text></View>)}</View>
          </AppCard>
          <HealthForm key={date + (records[date] ? '-saved' : '-new')} record={records[date]} date={date} saving={saving} onSave={record => persist(date, record)} onDelete={() => confirmAction({ title: '이날 건강 기록을 삭제할까요?', confirmText: '삭제', destructive: true, onConfirm: () => persist(date, null) })} />
          {periodPicker ? <HealthCalendarPeriodPicker period={periodPicker} month={month} today={today} onClose={() => setPeriodPicker(null)} onSelect={(year, monthIndex) => { setPeriodPicker(null); onMonth(year, monthIndex); }} /> : null}
        </>
      )}
    </>
  );
}

function HealthForm({ record, date, saving, onSave, onDelete }: { record?: HealthRecord; date: string; saving: boolean; onSave: (record: HealthRecord) => Promise<void>; onDelete: () => void }) {
  const [draft, setDraft] = useState<HealthRecord>(() => record ?? { ...emptyHealthRecord });
  const [vomitingTouched, setVomitingTouched] = useState(false);
  const hasVomitingChoice = Boolean(record) || vomitingTouched;
  const update = <K extends keyof HealthRecord>(key: K, value: HealthRecord[K]) => setDraft(current => ({ ...current, [key]: value }));
  const changed = JSON.stringify(draft) !== JSON.stringify(record ?? emptyHealthRecord) || (!record && vomitingTouched);
  const chooseVomiting = (vomiting: boolean) => {
    setVomitingTouched(true);
    setDraft(current => ({ ...current, vomiting, vomitType: vomiting ? current.vomitType : null, vomitCount: vomiting ? current.vomitCount : 1 }));
  };
  const today = new Date();
  const [year, month, day] = date.split('-').map(Number);
  const weekday = dayNames[new Date(year, month - 1, day).getDay()];
  const isToday = date === toDateKey(today);
  const dateLabel = `${year === today.getFullYear() ? '' : `${year}년 `}${month}월 ${day}일 (${weekday})`;
  return (
    <AppCard style={styles.formCard}>
      <View style={styles.recordHeader}>
        <View style={styles.recordHeading}><Ionicons name="heart-outline" size={22} color={colors.health} /><Text accessibilityRole="header" accessibilityLabel={`${year}년 ${month}월 ${day}일 ${weekday}요일 건강 기록`} style={styles.recordTitle}>건강 기록</Text></View>
        <Text style={styles.recordDate}>{isToday ? '오늘 · ' : ''}{dateLabel}</Text>
      </View>
      <View style={[styles.vomitBox, draft.vomiting && styles.vomitActive]}>
        <View style={styles.formTitle}>
          <Ionicons name="alert-circle-outline" size={21} color={draft.vomiting ? colors.danger : colors.inkSoft} />
          <Text style={styles.heading}>구토 증상</Text>
          <View style={styles.vomitChoices}>
            <Pressable accessibilityRole="button" accessibilityLabel="구토 없음" accessibilityState={{ selected: hasVomitingChoice && !draft.vomiting, disabled: saving }} disabled={saving} onPress={() => chooseVomiting(false)} style={[styles.vomitOption, hasVomitingChoice && !draft.vomiting && styles.vomitNone]}>
              <Text style={[styles.vomitOptionText, hasVomitingChoice && !draft.vomiting && styles.vomitNoneText]}>없음</Text>
            </Pressable>
            <View style={styles.vomitDivider} />
            <Pressable accessibilityRole="button" accessibilityLabel="구토 있음" accessibilityState={{ selected: hasVomitingChoice && draft.vomiting, disabled: saving }} disabled={saving} onPress={() => chooseVomiting(true)} style={[styles.vomitOption, hasVomitingChoice && draft.vomiting && styles.dangerToggle]}>
              <Text style={[styles.vomitOptionText, hasVomitingChoice && draft.vomiting && styles.selectedText]}>있음</Text>
            </Pressable>
          </View>
        </View>
        {draft.vomiting ? (
          <>
            <Text style={styles.meta}>구토 유형</Text>
            <View style={styles.options}>{['노란 위액', '사료 토', '거품/투명액', '이물질/기타'].map(type => <Choice key={type} label={type} active={draft.vomitType === type} disabled={saving} onPress={() => update('vomitType', type)} danger />)}</View>
            <Text style={styles.meta}>구토 횟수</Text>
            <View style={styles.options}>{[1, 2, 3, 4].map(n => <Choice key={n} label={n === 4 ? '4회 이상' : `${n}회`} active={draft.vomitCount === n} disabled={saving} onPress={() => update('vomitCount', n)} danger />)}</View>
          </>
        ) : null}
      </View>
      <Field title="식욕 / 음수량" icon="restaurant-outline"><Choice label="정상" active={draft.appetite === 'normal'} disabled={saving} onPress={() => update('appetite', 'normal')} /><Choice label="감소" active={draft.appetite === 'reduced'} disabled={saving} onPress={() => update('appetite', 'reduced')} /><Choice label="안 먹음" active={draft.appetite === 'none'} disabled={saving} onPress={() => update('appetite', 'none')} /></Field>
      <Field title="배변 상태" icon="leaf-outline"><Choice label="정상" active={draft.stool === 'normal'} disabled={saving} onPress={() => update('stool', 'normal')} /><Choice label="묽음/설사" active={draft.stool === 'loose'} disabled={saving} onPress={() => update('stool', 'loose')} /><Choice label="변비" active={draft.stool === 'constipation'} disabled={saving} onPress={() => update('stool', 'constipation')} /></Field>
      <Field title="활력 컨디션" icon="pulse-outline"><Choice label="활발함" active={draft.energy === 'active'} disabled={saving} onPress={() => update('energy', 'active')} /><Choice label="기력 저하" active={draft.energy === 'low'} disabled={saving} onPress={() => update('energy', 'low')} /></Field>
      <Field title="병원 / 투약" icon="medkit-outline"><Choice label="방문/투약 없음" active={!draft.treatment} disabled={saving} onPress={() => update('treatment', false)} /><Choice label="방문/투약 완료" active={draft.treatment} disabled={saving} onPress={() => update('treatment', true)} /></Field>
      <Text style={styles.heading}>특이사항 메모</Text>
      <TextInput accessibilityLabel="특이사항 메모" editable={!saving} multiline maxLength={500} value={draft.memo} onChangeText={text => update('memo', text)} placeholder="오늘의 건강 상태를 기록해 주세요." placeholderTextColor={colors.inkFaint} style={styles.memo} />
      <AppButton label={saving ? '저장 중...' : '건강 기록 저장하기'} icon="checkmark-outline" disabled={saving || !changed} onPress={() => void onSave(draft)} />
      {record ? <View style={styles.recordStatus}>{!changed ? <Ionicons name="checkmark-circle-outline" size={15} color={colors.success} /> : null}<Text accessibilityLiveRegion="polite" style={[styles.savedBadge, !changed && { color: colors.success }]}>{changed ? '수정 중' : '저장됨'}</Text></View> : null}
      {record ? <Pressable accessibilityRole="button" disabled={saving} onPress={onDelete} style={styles.delete}><Text style={styles.deleteText}>이날 기록 삭제</Text></Pressable> : null}
    </AppCard>
  );
}

function Field({ title, icon, children }: { title: string; icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return <View style={styles.field}><View style={styles.formTitle}><Ionicons name={icon} size={20} color={colors.orange} /><Text style={styles.heading}>{title}</Text></View><View style={styles.options}>{children}</View></View>;
}
function Choice({ label, active, onPress, disabled, danger }: { label: string; active: boolean; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active, disabled }} disabled={disabled} onPress={onPress} style={[styles.choice, active && (danger ? styles.dangerToggle : styles.choiceActive)]}><Text style={[styles.choiceText, active && styles.selectedText]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  moveCard: { gap: spacing.sm },
  flex: { flex: 1 }, healthContent: { gap: 10 }, dogScroll: { flexGrow: 0 }, tabs: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dogTab: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, minHeight: 42 },
  dogTabActive: { backgroundColor: colors.orange, borderColor: colors.orange }, tabText: { ...typography.label, color: colors.inkSoft }, selectedText: { color: colors.white, fontWeight: '700' },
  addTab: { width: 42, height: 42, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.white },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, profile: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, name: { ...typography.heading, fontSize: 17, lineHeight: 22, color: colors.ink }, meta: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  profileIconButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }, profileIcon: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ivorySoft },
  profileCard: { gap: spacing.sm, padding: spacing.md }, calendarCard: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm }, formCard: { gap: spacing.md, padding: spacing.md },
  summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, backgroundColor: colors.ivorySoft, borderRadius: radius.sm },
  summaryLabel: { ...typography.label, color: colors.inkSoft, fontWeight: '600' }, summaryMetrics: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }, summaryValue: { ...typography.label, color: colors.inkSoft, fontWeight: '400' }, summaryNumber: { fontWeight: '700' }, summarySeparator: { width: 1, height: 12, backgroundColor: colors.line },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  monthButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' }, monthArrow: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill }, monthArrowDisabled: { backgroundColor: 'transparent' },
  monthTitleRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: spacing.xs },
  periodButton: { minHeight: 40, paddingHorizontal: spacing.xs, alignItems: 'center', flexDirection: 'row', gap: 2, borderRadius: radius.sm },
  periodPressed: { backgroundColor: colors.ivorySoft },
  monthTitle: { ...typography.heading, color: colors.ink, fontSize: 18 },
  calendar: { flexDirection: 'row', flexWrap: 'wrap' }, weekCell: { width: '14.2857%', alignItems: 'center', justifyContent: 'center', height: 24 }, weekLabel: { ...typography.label, fontWeight: '600', color: colors.inkSoft }, dayCell: { width: '14.2857%', minHeight: 40, alignItems: 'center', justifyContent: 'center', padding: 1 },
  day: { width: 36, maxWidth: '100%', minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  smallDayCell: { minHeight: 36 }, smallDay: { width: 33, minHeight: 33 },
  today: { backgroundColor: colors.healthSoft }, daySelected: { backgroundColor: colors.health }, dayText: { ...typography.body, fontSize: 15, lineHeight: 22, color: colors.ink }, dayTextWithDots: { transform: [{ translateY: -3 }] }, future: { color: colors.inkFaint, opacity: 0.45 },
  dots: { position: 'absolute', bottom: 3, flexDirection: 'row', gap: 2 }, dot: { width: 5, height: 5, borderRadius: 3 }, legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6, paddingTop: spacing.sm, borderTopWidth: 1, borderColor: colors.line },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, legendText: { ...typography.caption, color: colors.inkSoft },
  formTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }, heading: { ...typography.body, color: colors.ink, fontWeight: '700' },
  recordHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, recordHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  recordTitle: { ...typography.heading, color: colors.ink }, recordDate: { ...typography.label, color: colors.health, fontSize: 13, lineHeight: 19, fontWeight: '700', fontVariant: ['tabular-nums'], backgroundColor: colors.healthSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, marginLeft: 'auto', textAlign: 'right', maxWidth: '100%' },
  recordStatus: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs }, savedBadge: { ...typography.caption, color: colors.inkSoft },
  vomitBox: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.ivory, padding: spacing.md, gap: spacing.sm },
  vomitActive: { backgroundColor: colors.dangerSoft, borderColor: '#DCB1AD' },
  vomitChoices: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.white, padding: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
  vomitDivider: { width: 1, height: 18, backgroundColor: colors.line },
  vomitOption: { minWidth: 48, minHeight: 34, paddingHorizontal: spacing.sm, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' }, vomitOptionText: { ...typography.label, color: colors.inkSoft },
  vomitNone: { backgroundColor: colors.successSoft }, vomitNoneText: { color: colors.success, fontWeight: '700' },
  dangerToggle: { backgroundColor: colors.danger, borderColor: colors.danger }, field: { gap: spacing.sm }, options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: { flexGrow: 1, minHeight: 40, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.ivory, borderRadius: radius.md }, choiceActive: { backgroundColor: colors.orange, borderColor: colors.orange }, choiceText: { ...typography.label, color: colors.inkSoft, textAlign: 'center' },
  memo: { ...typography.body, color: colors.ink, backgroundColor: colors.ivory, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, minHeight: 80, textAlignVertical: 'top' },
  delete: { alignItems: 'center', paddingVertical: spacing.sm }, deleteText: { ...typography.label, color: colors.danger }, localNotice: { ...typography.caption, color: colors.inkFaint, textAlign: 'center' },
});
