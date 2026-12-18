import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/LoadState';
import { WeatherIcon } from '../../components/WeatherIcon';
import { useWalkTimeRecommendation } from '../../hooks/useWalkTimeRecommendation';
import type { RootScreenProps, RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { DailyWeather, WalkTimeRecommendation, WalkTimeSlot } from '../../types/recommendation';
import { AIR_GRADE_COLOR, LEVEL_COLOR, dayLabel, formatTemperature, hourLabel, slotLabel } from '../../utils/recommendation';

// 산책하기 좋은 시간: 지금 날씨·미세먼지, 추천 시간(최대 3개)과 이유, 앞으로 24시간 점수
export function WalkTimeScreen({ navigation }: RootScreenProps<'WalkTime'>) {
  const { location, recommendation } = useWalkTimeRecommendation();
  const data = recommendation.data;

  let body;
  if (location.status === 'denied' || location.status === 'error') {
    body = (
      <AppCard>
        <Text style={styles.body}>{location.status === 'denied' ? '위치를 허용하면 우리 동네 날씨와 미세먼지로 산책하기 좋은 시간을 알려드려요.' : '현재 위치를 확인하지 못했어요.'}</Text>
        <View style={styles.actionSpacing}>
          <AppButton label={location.status === 'denied' ? '위치 허용하기' : '다시 시도'} variant="secondary" onPress={location.status === 'denied' ? location.request : location.refresh} />
        </View>
      </AppCard>
    );
  } else if (!data) {
    body = <LoadState fill loading={recommendation.loading || location.status === 'unknown'} error={recommendation.error} empty={!recommendation.loading && location.status === 'granted' && !recommendation.error} onRetry={recommendation.reload} />;
  } else {
    body = <RecommendationBody data={data} />;
  }

  return (
    <Screen title="산책하기 좋은 시간" onBack={navigation.goBack} fillContent>
      {body}
    </Screen>
  );
}

function RecommendationBody({ data }: { data: WalkTimeRecommendation }) {
  const { current, habit } = data;
  const conditionText = [current.conditionLabel, current.temperature === null ? null : formatTemperature(current.temperature)].filter(Boolean).join(' · ');

  return (
    <>
      <AppCard>
        <View style={styles.currentRow}>
          <View style={styles.currentIcon}>
            <WeatherIcon sky={current.sky} precipitation={current.precipitation} size={26} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.headline}>{current.headline}</Text>
            {conditionText ? <Text style={styles.caption}>{conditionText}</Text> : null}
          </View>
        </View>
        {current.airGrade ? (
          <View style={styles.airRow}>
            <View style={[styles.airChip, { backgroundColor: AIR_GRADE_COLOR[current.airGrade] }]}>
              <Text style={styles.airChipText}>미세먼지 {current.airGradeLabel}</Text>
            </View>
            <Text style={styles.caption}>
              {[current.pm10 === null ? null : `PM10 ${current.pm10}`, current.pm25 === null ? null : `PM2.5 ${current.pm25}`].filter(Boolean).join(' · ')}
              {current.stationName ? `  (${current.stationName} 측정소)` : ''}
            </Text>
          </View>
        ) : null}
      </AppCard>

      <Text style={styles.sectionTitle}>추천 시간</Text>
      {data.bestSlots.map((slot, index) => <BestSlotCard key={slot.time} slot={slot} rank={index} isNow={slot.time === data.hourly[0]?.time} />)}
      <Text style={styles.habit}>
        {habit.favoriteHours.length > 0
          ? `최근 90일 ${habit.walkCount}회 산책 · 평소 ${habit.usualMinutes}분 · 주로 ${habit.favoriteHours.map(hourLabel).join(', ')}에 걸었어요`
          : '산책 기록이 쌓이면 평소 산책하는 시간에 맞춰 추천해 드려요.'}
      </Text>

      <Text style={styles.sectionTitle}>시간별</Text>
      <AppCard style={styles.hourlyCard}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourlyScroll}>
          {data.hourly.map((slot, index) => <HourColumn key={slot.time} slot={slot} isNow={index === 0} />)}
        </ScrollView>
      </AppCard>

      {data.daily.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>날짜별</Text>
          <AppCard style={styles.dailyCard}>
            <DailyList daily={data.daily} />
          </AppCard>
        </>
      ) : null}

      <Text style={styles.source}>
        날씨: 기상청 단기예보 · 미세먼지: 한국환경공단 에어코리아{'\n'}
        실시간 측정값은 확정 전 자료라 바뀔 수 있어요.
        {data.sample ? '\n지금은 서버에 공공데이터 인증키가 없어 예시 날씨로 계산했어요.' : ''}
      </Text>
    </>
  );
}

function BestSlotCard({ slot, rank, isNow }: { slot: WalkTimeSlot; rank: number; isNow: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <AppCard>
      <View style={styles.bestHeader}>
        <View style={styles.flex}>
          <Text style={styles.bestEyebrow}>{rank === 0 ? '가장 좋아요' : `추천 ${rank + 1}`}</Text>
          <Text style={styles.bestTitle}>{slotLabel(slot.time, isNow)}</Text>
        </View>
        <View style={styles.bestMeta}>
          <WeatherIcon sky={slot.sky} precipitation={slot.precipitation} time={slot.time} size={20} />
          <Text style={styles.body}>{formatTemperature(slot.temperature)}</Text>
          <ScoreBadge score={slot.score} level={slot.level} />
        </View>
      </View>
      {slot.reasons.map((reason) => (
        <View key={reason} style={styles.reasonRow}>
          <Ionicons name="checkmark-outline" size={12} color={colors.orange} />
          <Text style={styles.reason}>{reason}</Text>
        </View>
      ))}
      <View style={styles.suggestRow}>
        <Text style={styles.suggest}>권장 산책 {slot.suggestedMinutes}분</Text>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => navigation.navigate('Course', { minutes: slot.suggestedMinutes })}>
          <Text style={styles.courseLink}>이 시간에 맞는 코스 ›</Text>
        </Pressable>
      </View>
    </AppCard>
  );
}

function DailyList({ daily }: { daily: DailyWeather[] }) {
  const mins = daily.map((d) => d.tempMin).filter((v): v is number => v !== null);
  const maxs = daily.map((d) => d.tempMax).filter((v): v is number => v !== null);
  const range = { min: Math.min(...mins), max: Math.max(...maxs) };
  return (
    <>
      {daily.map((day, index) => (
        <DailyRow key={day.date} day={day} isToday={index === 0} range={range} divider={index > 0} />
      ))}
    </>
  );
}

function DailyRow({ day, isToday, range, divider }: { day: DailyWeather; isToday: boolean; range: { min: number; max: number }; divider: boolean }) {
  const hasRange = day.tempMin !== null && day.tempMax !== null && range.max > range.min;
  const left = hasRange ? ((day.tempMin! - range.min) / (range.max - range.min)) * 100 : 0;
  const width = hasRange ? Math.max(((day.tempMax! - day.tempMin!) / (range.max - range.min)) * 100, 6) : 0;
  const showPop = day.precipitationProbability !== null && day.precipitationProbability >= 20;
  return (
    <View style={[styles.dailyRow, divider && styles.dailyRowDivider]}>
      <Text numberOfLines={1} style={[styles.dailyDay, isToday && styles.dailyDayToday]}>{dayLabel(day.date, isToday)}</Text>
      <View style={styles.dailyIconCol}>
        <View style={styles.dailyIconWrap}>
          <WeatherIcon sky={day.sky} precipitation={day.precipitation} size={19} />
        </View>
        <Text style={styles.dailyPop}>{showPop ? `${day.precipitationProbability}%` : ''}</Text>
      </View>
      <Text style={styles.dailyMin}>{formatTemperature(day.tempMin)}</Text>
      <View style={styles.dailyBarTrack}>
        {hasRange ? <View style={[styles.dailyBarFill, { left: `${left}%`, width: `${width}%` }]} /> : null}
      </View>
      <Text style={styles.dailyMax}>{formatTemperature(day.tempMax)}</Text>
    </View>
  );
}

function HourColumn({ slot, isNow }: { slot: WalkTimeSlot; isNow: boolean }) {
  const showPop = slot.precipitationProbability !== null && slot.precipitationProbability >= 20;
  return (
    <View style={styles.hourColumn}>
      <Text style={[styles.hourColumnLabel, isNow && styles.hourColumnLabelNow]}>{slotLabel(slot.time, isNow)}</Text>
      <WeatherIcon sky={slot.sky} precipitation={slot.precipitation} time={slot.time} size={22} />
      <Text style={styles.hourColumnPop}>{showPop ? `${slot.precipitationProbability}%` : ''}</Text>
      <Text style={styles.hourColumnTemp}>{formatTemperature(slot.temperature)}</Text>
    </View>
  );
}

function ScoreBadge({ score, level }: Pick<WalkTimeSlot, 'score' | 'level'>) {
  return (
    <View style={[styles.badge, { borderColor: LEVEL_COLOR[level] }]}>
      <Text style={[styles.badgeText, { color: LEVEL_COLOR[level] }]}>{score}점</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.section },
  body: { ...typography.body, color: colors.ink },
  caption: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  actionSpacing: { marginTop: spacing.md },
  currentRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  currentIcon: { alignItems: 'center', height: 48, justifyContent: 'center', width: 48 },
  headline: { ...typography.heading, color: colors.ink },
  airRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  airChip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  airChipText: { ...typography.label, color: colors.white },
  sectionTitle: { ...typography.heading, color: colors.ink },
  bestHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  bestEyebrow: { ...typography.label, color: colors.orange },
  bestTitle: { ...typography.title, color: colors.ink },
  bestMeta: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  badge: { borderRadius: radius.pill, borderWidth: 1.5, marginLeft: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  badgeText: { ...typography.label },
  reasonRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  reason: { ...typography.body, color: colors.ink, flex: 1 },
  suggestRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  suggest: { ...typography.label, color: colors.inkSoft },
  courseLink: { ...typography.label, color: colors.orange },
  habit: { ...typography.caption, color: colors.inkSoft, marginTop: -spacing.xs },
  hourlyCard: { paddingHorizontal: spacing.sm },
  hourlyScroll: { gap: spacing.lg, paddingHorizontal: spacing.sm },
  hourColumn: { alignItems: 'center', gap: 6, width: 44 },
  hourColumnLabel: { ...typography.caption, color: colors.inkSoft },
  hourColumnLabelNow: { color: colors.ink, fontWeight: '700' },
  hourColumnPop: { ...typography.caption, color: colors.info, minHeight: 14 },
  hourColumnTemp: { ...typography.body, color: colors.ink, fontWeight: '700' },
  dailyCard: { paddingVertical: spacing.xs },
  dailyRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  dailyRowDivider: { borderTopColor: colors.line, borderTopWidth: 1 },
  dailyDay: { ...typography.label, color: colors.ink, fontWeight: '700', width: 48 },
  dailyDayToday: { color: colors.orange },
  dailyIconCol: { alignItems: 'center', width: 36, height: 33 },
  dailyIconWrap: { position: 'absolute', top: 7, left: 0, right: 0, alignItems: 'center' },
  dailyPop: { ...typography.caption, color: colors.info, minHeight: 14, marginTop: 19 },
  dailyMin: { ...typography.label, color: colors.inkSoft, width: 30, textAlign: 'right' },
  dailyBarTrack: { backgroundColor: colors.ivorySoft, borderRadius: radius.pill, flex: 1, height: 4 },
  dailyBarFill: { backgroundColor: colors.orange, borderRadius: radius.pill, height: 4, position: 'absolute' },
  dailyMax: { ...typography.label, color: colors.ink, fontWeight: '700', width: 30 },
  source: { ...typography.caption, color: colors.inkFaint },
});
