import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { AppButton } from '../components/AppButton';
import { BrandWordmark } from '../components/BrandWordmark';
import { WalkStreakFlame } from '../components/WalkStreakFlame';
import { DogAvatar } from '../components/dog/DogAvatar';
import { HomeDog } from '../components/dog/HomeDog';
import { NaverWebMap } from '../components/map/NaverWebMap';
import { CLIENT_ID } from '../components/map/naverMapCommon';
import { courseService } from '../api/course/courseService';
import { walkService } from '../api/walk/walkService';
import { useAsyncData } from '../hooks/useAsyncData';
import { useWalkTimeRecommendation } from '../hooks/useWalkTimeRecommendation';
import { useMainDog } from '../store/dogStore';
import { dogSummary } from '../utils/format';
import { formatDistance, formatDuration } from '../utils/geo';
import { conditionIcon, formatTemperature } from '../utils/recommendation';
import { addDays, estimateKcal, homeWalkStatus, summarize, toDateKey, walkDateKey, walkStreak, weekSummaries } from '../utils/walkStats';
import { colors, radius, spacing, typography } from '../theme';

const parkPhoto = require('../../assets/park-walk.jpg');

const homeGreeting = {
  idle: { title: '오늘 산책 어때요?', mood: 'idle' },
  consecutive: { title: '오늘도 산책 어때요?', mood: 'happy' },
  resting: { title: '산책 하고 싶어요..', mood: 'resting' },
} as const;

// 반려견 이름·산책 통계는 서버 데이터, 날씨·추천 시간은 내 위치 기준 추천 API (위치 권한이 없으면 안내 문구)
export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isFocused = useIsFocused();
  const mainDog = useMainDog();
  const weightKg = mainDog?.weightKg;

  // 연속 산책 일수까지 보려고 이번 주보다 넉넉히 최근 60일을 받는다
  const walks = useAsyncData(() => {
    const now = new Date();
    return walkService.getMyWalks({ from: toDateKey(addDays(now, -59)), to: toDateKey(now) });
  }, []);
  // 산책을 마치고 돌아오거나 기록을 지우고 돌아오면 다시 불러온다
  const { reload } = walks;
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const today = new Date();
  const todayKey = toDateKey(today);
  const greeting = homeGreeting[homeWalkStatus(walks.error ? null : walks.data, mainDog?.id, today)];
  const stats = useMemo(() => {
    const list = walks.data ?? [];
    const now = new Date();
    const week = weekSummaries(list, now);
    const weekKeys = new Set(week.map((day) => day.dateKey));
    return {
      today: summarize(list.filter((walk) => walkDateKey(walk) === todayKey)),
      week,
      weekTotal: summarize(list.filter((walk) => weekKeys.has(walkDateKey(walk)))),
      streak: walkStreak(list, now),
    };
  }, [walks.data, todayKey]);
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const dayOfMonth = today.getDate();
  const weekday = `${stats.week[(today.getDay() + 6) % 7].day}요일`;
  const [selectedDayIndex, setSelectedDayIndex] = useState((today.getDay() + 6) % 7);
  const selectedDay = stats.week[selectedDayIndex];
  const todayKcal = estimateKcal(stats.today.distanceMeters, weightKg);
  const selectedKcal = estimateKcal(selectedDay.distanceMeters, weightKg);
  const openHistory = () => navigation.navigate('WalkHistory');

  const { location, recommendation } = useWalkTimeRecommendation();
  const walkTimes = recommendation.data;
  const best = walkTimes?.bestSlots[0];
  const openWalkTime = () => navigation.navigate('WalkTime');
  // 추천 시간의 권장 산책 시간에 맞는 코스 (추천 시간을 못 받으면 서버가 평소 산책 시간으로)
  const courseMinutes = best?.suggestedMinutes;
  const position = location.location;
  const courses = useAsyncData(
    () => (position ? courseService.recommend(position, courseMinutes) : Promise.resolve(null)),
    [position?.latitude, position?.longitude, courseMinutes],
  );
  const topCourse = courses.data?.courses[0];
  const openCourse = () => navigation.navigate('Course', courseMinutes ? { minutes: courseMinutes } : undefined);
  const openProfile = () => navigation.navigate('Tabs', {
    screen: '설정',
    params: { screen: 'ProfileHome', params: { section: 'dogs' }, initial: false },
  });
  const coursePath = topCourse && topCourse.path.length > 1 ? topCourse.path : null;
  const weather = weatherCopy();
  const courseTitle = topCourse?.title ?? '우리 동네 산책 코스';
  const courseDetail = topCourse?.subtitle ?? (
    courses.loading && position ? '주변 코스를 찾고 있어요' : '내 주변 공원과 추천 코스 보기'
  );

  function weatherCopy() {
    if (location.status === 'denied') return { title: '위치를 허용하면 날씨를 알려드려요', body: '눌러서 우리 동네 날씨·미세먼지 보기' };
    if (location.status === 'error' || recommendation.error) return { title: '날씨를 불러오지 못했어요', body: '눌러서 다시 확인해 보세요' };
    if (!walkTimes) return { title: '날씨를 확인하고 있어요', body: '잠시만 기다려 주세요' };
    const { current } = walkTimes;
    const body = [current.conditionLabel, current.temperature === null ? null : formatTemperature(current.temperature), current.airGradeLabel ? `미세먼지 ${current.airGradeLabel}` : null]
      .filter(Boolean).join(' · ');
    return { title: current.headline, body: body || '날씨 정보가 없어요' };
  }

  const previewPath = isFocused && CLIENT_ID ? coursePath : null;

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.header}>
            <BrandWordmark />
            <Text accessibilityLabel={`${year}년 ${month}월 ${dayOfMonth}일 ${weekday}`} style={styles.date}>
              {year}.{month}.{dayOfMonth} {weekday}
            </Text>
          </View>

          <View style={styles.welcome}>
            <View style={styles.intro}>
              <View style={styles.introCopy}>
                <Text accessibilityRole="header" style={styles.greetingTitle}>{greeting.title}</Text>
                {!mainDog ? <Text style={styles.detailText}>우리 아이와 함께 걷는 우리 동네</Text> : null}
              </View>
              {mainDog ? <HomeDog mood={greeting.mood} active={isFocused} /> : null}
            </View>
            {mainDog ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${mainDog.name} 프로필 보기`} onPress={openProfile} style={({ pressed }) => [styles.dogLink, pressed && styles.pressed]}>
                <DogAvatar dog={mainDog} size={36} iconSize={17} />
                <View style={styles.dogCopy}>
                  <Text style={[styles.rowTitle, styles.dogText]}>{mainDog.name}</Text>
                  <Text style={[styles.detailText, styles.dogText]}>{dogSummary(mainDog)}</Text>
                </View>
                <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.walkSection}>
            <Pressable accessibilityRole="button" onPress={openWalkTime} style={({ pressed }) => [styles.weather, pressed && styles.pressed]}>
              <View style={styles.weatherIcon}>
                <Ionicons name={walkTimes ? conditionIcon(walkTimes.current.sky, walkTimes.current.precipitation) : 'partly-sunny-outline'} size={22} color={colors.inkSoft} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{weather.title}</Text>
                <Text style={styles.detailText}>{weather.body}</Text>
              </View>
              <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
            </Pressable>
            <AppButton icon="paw" label="산책 시작하기" onPress={() => navigation.navigate('Walk')} />
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>추천 산책 코스</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`추천 산책 코스 보기, ${courseTitle}`} onPress={openCourse} style={({ pressed }) => [styles.courseCard, pressed && styles.pressed]}>
              {previewPath ? (
                <View pointerEvents="none" style={styles.routePreview}>
                  <NaverWebMap
                    style={StyleSheet.absoluteFill}
                    initialCamera={{ ...previewPath[0], zoom: 15 }}
                    myLocation={null}
                    follow={false}
                    route={previewPath}
                    fitRoute
                    showRouteEndpoints
                    errorFallback={<Image source={parkPhoto} style={styles.fillImage} />}
                  />
                </View>
              ) : null}
              <View style={styles.courseRow}>
                {previewPath ? null : <Image source={parkPhoto} style={styles.courseThumb} />}
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{courseTitle}</Text>
                  <Text style={styles.detailText}>{courseDetail}</Text>
                  {topCourse ? (
                    <View style={styles.courseMetrics}>
                      <CourseMetric icon="footsteps-outline" label={formatDistance(topCourse.distanceMeters)} />
                      <CourseMetric icon="time-outline" label={`약 ${topCourse.estimatedMinutes}분`} />
                    </View>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
              </View>
            </Pressable>
          </View>

          <View>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>오늘의 활동</Text>
              <Pressable accessibilityRole="button" style={styles.textButton} onPress={openHistory}><Text style={styles.link}>기록 보기</Text></Pressable>
            </View>
            {walks.data ? (
              <View style={styles.stats}>
                <Stat value={formatDistance(stats.today.distanceMeters)} label="거리" />
                <Stat value={formatDuration(stats.today.durationSeconds)} label="산책 시간" />
                <Stat value={todayKcal === null ? '–' : `${todayKcal} kcal`} label={todayKcal === null ? '칼로리 (체중 필요)' : '소모 칼로리'} />
              </View>
            ) : null}
            {walks.error || !walks.data ? (
              <Text style={styles.detailText}>{walks.error ? '산책 기록을 불러오지 못했어요.' : '산책 기록을 불러오고 있어요.'}</Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>이번 주 활동</Text>
              <Pressable accessibilityRole="button" style={styles.textButton} onPress={openHistory}><Text style={styles.link}>자세히 보기</Text></Pressable>
            </View>
            {walks.data ? (
              <View style={styles.weekCard}>
                <View style={styles.weekSummary}>
                  <Text style={styles.weekHeadline}>{stats.weekTotal.count}회 산책</Text>
                  <View style={styles.streak}>
                    <WalkStreakFlame days={stats.streak} />
                    <Text style={styles.detailText}>{stats.streak}일 연속</Text>
                  </View>
                </View>
                <View style={styles.weekDays}>
                  {stats.week.map(({ day, count }, index) => {
                    const selected = selectedDayIndex === index;
                    const walked = count > 0;

                    return (
                      <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}요일 산책 기록 보기`} accessibilityState={{ selected }} onPress={() => setSelectedDayIndex(index)} style={styles.weekDay}>
                        <Text style={[styles.dayLabel, selected && styles.dayLabelSelected]}>{day}</Text>
                        <View style={[styles.dayDot, walked && styles.dayDotActive, selected && (walked ? styles.dayDotSelectedActive : styles.dayDotSelected)]}>
                          {walked ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable accessibilityRole="button" onPress={openHistory} style={({ pressed }) => [styles.dayDetail, pressed && styles.pressed]}>
                  <Ionicons name={selectedDay.count > 0 ? 'footsteps-outline' : 'calendar-clear-outline'} size={20} color={colors.inkSoft} />
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowTitle}>{selectedDay.day}요일 산책 기록</Text>
                    {selectedDay.count > 0 ? (
                      <Text style={styles.detailText}>{selectedDay.count}회 · {formatDistance(selectedDay.distanceMeters)} · {formatDuration(selectedDay.durationSeconds)}{selectedKcal === null ? '' : ` · ${selectedKcal}kcal`}</Text>
                    ) : (
                      <Text style={styles.detailText}>{selectedDay.dateKey > todayKey ? '아직 오지 않은 날이에요.' : '이날의 산책 기록이 없어요.'}</Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
                </Pressable>
                <View style={styles.weekFooter}>
                  <Text style={styles.detailText}><Text style={styles.metricStrong}>{formatDistance(stats.weekTotal.distanceMeters)}</Text> 총 거리</Text>
                  <Text style={styles.detailText}><Text style={styles.metricStrong}>{formatDuration(stats.weekTotal.durationSeconds)}</Text> 함께한 시간</Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CourseMetric({ icon, label }: { icon: ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={styles.courseMetric}>
      <Ionicons name={icon} size={17} color={colors.inkSoft} />
      <Text style={styles.courseMetricText}>{label}</Text>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ivory },
  scroll: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.section },
  content: { alignSelf: 'center', gap: spacing.lg, maxWidth: 560, width: '100%' },
  header: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', minHeight: 36 },
  pressed: { opacity: 0.75 },
  welcome: { gap: spacing.xs },
  intro: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  introCopy: { flex: 1, gap: spacing.xs },
  date: { ...typography.body, color: colors.ink, flexShrink: 1, fontVariant: ['tabular-nums'], fontWeight: '700', textAlign: 'right' },
  greetingTitle: { ...typography.display, color: colors.ink, fontSize: 26, lineHeight: 34 },
  dogLink: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 44, paddingVertical: spacing.xs },
  dogCopy: { alignItems: 'center', columnGap: spacing.sm, flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  dogText: { flexShrink: 1, lineHeight: 20 },
  fillImage: { ...StyleSheet.absoluteFill, height: '100%', width: '100%' },
  walkSection: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  weather: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, minHeight: 44 },
  weatherIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.sm, height: 36, justifyContent: 'center', width: 36 },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...typography.body, color: colors.ink, fontWeight: '700' },
  detailText: { ...typography.label, color: colors.inkSoft, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  section: { gap: spacing.sm },
  sectionHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between' },
  sectionTitle: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  textButton: { justifyContent: 'center', minHeight: 44 },
  link: { ...typography.label, color: colors.orange, fontSize: 13, lineHeight: 18 },
  courseCard: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  routePreview: { backgroundColor: colors.ivorySoft, height: 144, overflow: 'hidden' },
  courseRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 84, padding: spacing.md },
  courseThumb: { backgroundColor: colors.ivorySoft, borderRadius: radius.sm, height: 64, width: 64 },
  courseMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  courseMetric: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  courseMetricText: { ...typography.label, color: colors.ink },
  stats: { borderBottomColor: colors.line, borderBottomWidth: 1, borderTopColor: colors.line, borderTopWidth: 1, flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  stat: { flex: 1, gap: spacing.xs },
  statValue: { ...typography.heading, color: colors.ink, fontVariant: ['tabular-nums'] },
  statLabel: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  weekCard: { backgroundColor: colors.white, borderRadius: radius.lg, gap: spacing.md, padding: spacing.lg },
  weekSummary: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  weekHeadline: { ...typography.heading, color: colors.ink },
  streak: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', flex: 1, gap: spacing.xs, minHeight: 44 },
  dayLabel: { ...typography.label, color: colors.inkSoft },
  dayLabelSelected: { color: colors.orange, fontWeight: '800' },
  dayDot: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 28, justifyContent: 'center', width: 28 },
  dayDotActive: { backgroundColor: colors.inkSoft },
  dayDotSelected: { backgroundColor: colors.orangeSoft, borderColor: colors.orange, borderWidth: 2 },
  dayDotSelectedActive: { backgroundColor: colors.orange },
  dayDetail: { alignItems: 'center', backgroundColor: colors.ivory, borderRadius: radius.md, flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  weekFooter: { borderTopColor: colors.line, borderTopWidth: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between', paddingTop: spacing.md },
  metricStrong: { color: colors.ink, fontWeight: '800' },
});
