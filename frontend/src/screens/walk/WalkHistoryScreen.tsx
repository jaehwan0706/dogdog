import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { walkService } from '../../api/walk/walkService';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/LoadState';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useDogs } from '../../store/dogStore';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { Walk } from '../../types/walk';
import { formatDistance, formatDuration } from '../../utils/geo';
import { MIN_COUNTED_WALK_METERS, isCountedWalk, participantLabel, summarize, toDateKey, walkDateKey, walkIncludesDog, walkParticipants } from '../../utils/walkStats';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

// 산책 기록을 월별로 보여주고 선택한 산책을 상세 화면 또는 지도에서 연다.
export function WalkHistoryScreen({ navigation, route }: RootScreenProps<'WalkHistory'>) {
  const pickForMap = route.params?.pickForMap === true;
  const dogId = route.params?.dogId;
  const { dogs } = useDogs();
  const dogName = dogs?.find(dog => dog.id === dogId)?.name;
  const now = new Date();
  // 보고 있는 달의 1일
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const isCurrentMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();

  const walks = useAsyncData(() => {
    const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    return walkService.getMyWalks({ from: toDateKey(month), to: toDateKey(lastDay) });
  }, [month.getTime()]);
  // 결과 화면에서 기록을 지우고 돌아오면 다시 불러온다
  const { reload } = walks;
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const moveMonth = (offset: number) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  const list = !walks.loading && !walks.error ? (walks.data ?? []).filter(walk => dogId === undefined || walkIncludesDog(walk, dogId)) : [];
  const total = summarize(list);
  const groups = groupByDate(list);

  const openWalk = (walkId: number) => {
    if (pickForMap) {
      navigation.popTo('Tabs', { screen: '지도', params: { walkId } });
      return;
    }
    navigation.navigate('WalkResult', { walkId });
  };

  return (
    <Screen title={pickForMap ? '지도에서 볼 산책 선택' : '산책 기록'} subtitle={dogName ? `${dogName}의 산책 기록` : undefined} onBack={navigation.goBack} fillContent>
      <View style={styles.monthBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="이전 달" hitSlop={10} onPress={() => moveMonth(-1)}>
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.ink} />
        </Pressable>
        <Text style={styles.monthTitle}>{month.getFullYear()}년 {month.getMonth() + 1}월</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="다음 달" hitSlop={10} disabled={isCurrentMonth} onPress={() => moveMonth(1)}>
          <MaterialCommunityIcons name="chevron-right" size={26} color={isCurrentMonth ? colors.line : colors.ink} />
        </Pressable>
      </View>

      <AppCard style={styles.summaryCard}>
        <View style={styles.summary}>
          <SummaryItem value={`${total.count}회`} label="산책" />
          <SummaryItem value={formatDistance(total.distanceMeters)} label="총 거리" />
          <SummaryItem value={formatDuration(total.durationSeconds)} label="총 시간" />
        </View>
        {total.count < list.length ? <Text style={styles.excluded}>{MIN_COUNTED_WALK_METERS}m보다 짧은 산책 {list.length - total.count}개는 횟수와 합계에 넣지 않았어요.</Text> : null}
      </AppCard>

      {walks.loading || walks.error || list.length === 0 ? (
        <LoadState fill loading={walks.loading} error={walks.error} empty emptyText="이 달에는 산책 기록이 없어요" description="산책을 마치면 이곳에 기록이 남아요." icon="footsteps-outline" onRetry={reload} />
      ) : (
        groups.map(([dateKey, items]) => (
          <View key={dateKey} style={styles.group}>
            <Text style={styles.groupTitle}>{formatDateHeader(dateKey)}</Text>
            {items.map((walk) => (
              <Pressable
                key={walk.id}
                accessibilityRole="button"
                onPress={() => openWalk(walk.id)}
                style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
              >
                <View style={styles.itemIcon}><MaterialCommunityIcons name="walk" size={20} color={colors.inkSoft} /></View>
                <View style={styles.itemCopy}>
                  <Text style={styles.itemTitle}>{formatDistance(walk.distanceMeters)} · {formatDuration(walk.durationSeconds)}{isCountedWalk(walk) ? '' : ' · 횟수 제외'}</Text>
                  <Text style={styles.itemBody}>{walk.startedAt.slice(11, 16)} 시작{participantLabel(walkParticipants(walk), dogs) ? ` · ${participantLabel(walkParticipants(walk), dogs)}` : ''}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.inkFaint} />
              </Pressable>
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

// 서버가 최신순으로 주므로 순서를 유지한 채 날짜별로 묶는다
function groupByDate(walks: Walk[]) {
  const groups = new Map<string, Walk[]>();
  for (const walk of walks) {
    const key = walkDateKey(walk);
    groups.set(key, [...(groups.get(key) ?? []), walk]);
  }
  return [...groups.entries()];
}

// "2026-11-17" → "11월 17일 (화)"
function formatDateHeader(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return `${month}월 ${day}일 (${DAY_LABELS[date.getDay()]})`;
}

function SummaryItem({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  excluded: { ...typography.caption, color: colors.inkSoft, marginTop: spacing.sm, textAlign: 'center' },
  monthBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  monthTitle: { ...typography.heading, color: colors.ink },
  summaryCard: { backgroundColor: colors.orangeSoft, borderColor: colors.orangeLine },
  summary: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryItem: { alignItems: 'center', flex: 1 },
  summaryValue: { ...typography.heading, color: colors.ink },
  summaryLabel: { ...typography.caption, color: colors.inkSoft, marginTop: spacing.xs },
  center: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.section },
  empty: { ...typography.body, color: colors.inkSoft },
  group: { gap: spacing.sm },
  groupTitle: { ...typography.label, color: colors.inkSoft },
  item: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  itemPressed: { backgroundColor: colors.ivory },
  itemIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.md, height: 38, justifyContent: 'center', width: 38 },
  itemCopy: { flex: 1 },
  itemTitle: { ...typography.label, color: colors.ink },
  itemBody: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
});
