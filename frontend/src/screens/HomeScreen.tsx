import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { AppButton } from '../components/AppButton';
import { BrandWordmark } from '../components/BrandWordmark';
import { LoadState } from '../components/LoadState';
import { WalkStreakFlame } from '../components/WalkStreakFlame';
import { DogAvatar } from '../components/dog/DogAvatar';
import { HomeDog } from '../components/dog/HomeDog';
import { NaverWebMap } from '../components/map/NaverWebMap';
import { CLIENT_ID } from '../components/map/naverMapCommon';
import { WeatherIcon } from '../components/WeatherIcon';
import { courseService } from '../api/course/courseService';
import { walkService } from '../api/walk/walkService';
import { useAsyncData } from '../hooks/useAsyncData';
import { useWalkTimeRecommendation } from '../hooks/useWalkTimeRecommendation';
import { dogStore, useDogs, useSelectedDog } from '../store/dogStore';
import { dogSummary } from '../utils/format';
import { formatDistance, formatDuration } from '../utils/geo';
import { formatTemperature } from '../utils/recommendation';
import { KCAL_NOTE, addDays, estimateKcal, homeWalkStatus, summarize, toDateKey, walkDateKey, walkIncludesDog, walkStreak, weekSummaries } from '../utils/walkStats';
import { colors, radius, spacing, typography } from '../theme';

const parkPhoto = require('../../assets/park-walk.jpg');

const homeGreeting = {
  idle: { title: '오늘 산책 어때요?', compactTitle: '오늘 산책\n어때요?', mood: 'idle' },
  consecutive: { title: '오늘도 산책 어때요?', compactTitle: '오늘도 산책\n어때요?', mood: 'happy' },
  resting: { title: '산책 하고 싶어요..', compactTitle: '산책 하고\n싶어요..', mood: 'resting' },
} as const;

// 반려견 이름·산책 통계는 서버 데이터, 날씨·추천 시간은 내 위치 기준 추천 API (위치 권한이 없으면 안내 문구)
export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isFocused = useIsFocused();
  const mainDog = useSelectedDog();
  const { dogs } = useDogs();
  const multipleDogs = (dogs?.length ?? 0) > 1;
  const { width, fontScale } = useWindowDimensions();
  const mascotSize = width < 360 ? 72 : 80;
  const profilePhotoSize = width < 360 ? 76 : 88;
  // 두 마리의 문구 길이와 로딩 상태가 달라도 아래 섹션의 시작 위치는 그대로 유지한다.
  // 글꼴 확대 설정에서는 줄 높이에 맞춰 공간도 함께 커진다.
  const introMinHeight = Math.max(mascotSize + 6, Math.ceil((typography.label.lineHeight + 31 * 2) * fontScale + 2));
  const weatherDetailLines = width / fontScale < 360 ? 2 : 1;
  const weatherMinHeight = Math.ceil((typography.body.lineHeight * 2 + 18 * weatherDetailLines) * fontScale + 2);
  const courseRowMinHeight = Math.ceil((23 * 2 + 18 + typography.label.lineHeight) * fontScale + spacing.md * 2 + spacing.xs * 4);
  const weightKg = mainDog?.weightKg;

  // 연속 산책 일수까지 보려고 이번 주보다 넉넉히 최근 60일을 받는다
  const walks = useAsyncData(() => {
    const now = new Date();
    return walkService.getMyWalks({ from: toDateKey(addDays(now, -59)), to: toDateKey(now) });
  }, []);
  // 산책을 마치고 돌아오거나 기록을 지우고 돌아오면 다시 불러온다
  const { reload } = walks;
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  // 산책 중에 앱이 꺼졌으면 버튼 문구로 이어서 기록할 수 있음을 알려 준다
  const [walkInProgress, setWalkInProgress] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    walkService.getCurrent().then((walk) => { if (active) setWalkInProgress(walk !== null); }).catch(() => {});
    return () => { active = false; };
  }, []));

  const today = new Date();
  const todayKey = toDateKey(today);
  const greeting = homeGreeting[homeWalkStatus(walks.error ? null : walks.data, mainDog?.id, today)];
  const stats = useMemo(() => {
    const allWalks = walks.data ?? [];
    // 여러 반려견의 거리·시간을 섞어 선택한 아이의 활동으로 표시하지 않는다.
    const list = multipleDogs && mainDog ? allWalks.filter(walk => walkIncludesDog(walk, mainDog.id)) : allWalks;
    const now = new Date();
    const week = weekSummaries(list, now);
    const weekKeys = new Set(week.map((day) => day.dateKey));
    return {
      today: summarize(list.filter((walk) => walkDateKey(walk) === todayKey)),
      week,
      weekTotal: summarize(list.filter((walk) => weekKeys.has(walkDateKey(walk)))),
      streak: walkStreak(list, now),
    };
  }, [walks.data, todayKey, multipleDogs, mainDog?.id]);
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const dayOfMonth = today.getDate();
  const weekday = `${stats.week[(today.getDay() + 6) % 7].day}요일`;
  const [selectedDayIndex, setSelectedDayIndex] = useState((today.getDay() + 6) % 7);
  const selectedDay = stats.week[selectedDayIndex];
  const todayKcal = estimateKcal(stats.today.distanceMeters, weightKg);
  const selectedKcal = estimateKcal(selectedDay.distanceMeters, weightKg);
  const openHistory = () => navigation.navigate('WalkHistory', multipleDogs && mainDog ? { dogId: mainDog.id } : undefined);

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
  const openProfile = () => {
    if (!mainDog) return;
    navigation.navigate('Tabs', {
      screen: '설정',
      params: { screen: 'DogEdit', params: { dogId: mainDog.id, fromHome: true }, initial: false },
    });
  };
  const addDog = () => navigation.navigate('Tabs', {
    screen: '설정',
    params: { screen: 'DogEdit', params: { fromHome: true }, initial: false },
  });
  const openHealth = () => navigation.navigate('Tabs', {
    screen: '설정',
    params: { screen: 'DogHealth', params: { dogId: mainDog?.id, fromHome: true }, initial: false },
  });
  const coursePath = topCourse && topCourse.path.length > 1 ? topCourse.path : null;
  const weather = weatherCopy();
  const courseTitle = topCourse?.title ?? '우리 동네 산책 코스';
  const courseDetail = topCourse?.subtitle ?? (
    courses.loading && position ? '주변 코스를 찾고 있어요' : '내 주변 공원과 추천 코스 보기'
  );
  // 코스를 찾는 동안에는 기본 사진 대신 로딩 표시를 보여줘서, 찾고 나서 지도로 바뀔 때
  // 사진→지도로 순간 바뀌어 보이는 깜빡임을 막는다. 위치 권한이 없거나(denied)
  // 끝까지 코스를 찾지 못했을 때만 기본 사진을 보여준다.
  const courseLoading = location.status === 'unknown' || (!!position && courses.loading);

  function weatherCopy() {
    if (location.status === 'denied') return { title: '위치를 허용하면 날씨를 알려드려요', body: '눌러서 우리 동네 날씨·미세먼지 보기' };
    if (location.status === 'error' || recommendation.error) return { title: '날씨를 불러오지 못했어요', body: '눌러서 다시 확인해 보세요' };
    if (!walkTimes) return { title: '날씨를 확인하고 있어요', body: '잠시만 기다려 주세요' };
    const { current } = walkTimes;
    const body = [current.conditionLabel, current.temperature === null ? null : formatTemperature(current.temperature), current.airGradeLabel ? `미세먼지 ${current.airGradeLabel}` : null]
      .filter(Boolean).join(' · ');
    return { title: current.headline, body: body || '날씨 정보가 없어요' };
  }

  // 처음 지도를 보여준 뒤에는 탭을 옮겼다 돌아와도(isFocused 깜빡임) 사진으로
  // 되돌아가지 않게 유지한다. 지도를 아직 한 번도 못 띄웠을 때만 포커스를 기다린다.
  const [hasShownMap, setHasShownMap] = useState(false);
  const previewPath = (isFocused || hasShownMap) && CLIENT_ID ? coursePath : null;
  useEffect(() => {
    if (previewPath) setHasShownMap(true);
  }, [previewPath]);

  return (
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.header}>
            <BrandWordmark icon="paw" />
            <Text accessibilityLabel={`${year}년 ${month}월 ${dayOfMonth}일 ${weekday}`} style={styles.date}>
              {year}.{month}.{dayOfMonth} {weekday}
            </Text>
          </View>

          <View style={styles.welcome}>
            <View style={[styles.intro, { minHeight: introMinHeight }]}>
              <View style={styles.introCopy}>
                <Text style={styles.greetingEyebrow}>우리 아이의 하루</Text>
                <Text accessibilityRole="header" accessibilityLabel={greeting.title} numberOfLines={2} style={styles.greetingTitle}>{width < 360 || (width < 400 && greeting.mood === 'happy') ? greeting.compactTitle : greeting.title}</Text>
                {!mainDog ? <Text style={styles.detailText}>우리 아이와 함께 걷는 우리 동네</Text> : null}
              </View>
              {mainDog ? (
                <View style={[styles.mascotScene, { width: mascotSize + 6, height: mascotSize + 6 }]}>
                  <HomeDog mood={greeting.mood} active={isFocused} size={mascotSize} />
                </View>
              ) : null}
            </View>
            {dogs ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dogPicker} contentContainerStyle={styles.dogTabs}>
                {multipleDogs && dogs.map(dog => {
                  const selected = dog.id === mainDog?.id;
                  return (
                    <Pressable key={dog.id} accessibilityRole="tab" accessibilityLabel={`${dog.name} 선택`} accessibilityState={{ selected }} onPress={() => dogStore.select(dog.id)} style={({ pressed }) => [styles.dogTab, selected && styles.dogTabSelected, pressed && styles.pressed]}>
                      <DogAvatar dog={dog} size={25} iconSize={14} />
                      <Text numberOfLines={1} style={[styles.dogTabLabel, selected && styles.dogTabLabelSelected]}>{dog.name}</Text>
                      <Ionicons name="checkmark" size={14} color={selected ? colors.white : 'transparent'} accessible={false} />
                    </Pressable>
                  );
                })}
                <Pressable accessibilityRole="button" accessibilityLabel="반려견 추가" onPress={addDog} style={({ pressed }) => [styles.dogTab, pressed && styles.pressed]}>
                  <Ionicons name="add" size={18} color={colors.orange} />
                  <Text style={styles.dogTabLabel}>반려견 추가</Text>
                </Pressable>
              </ScrollView>
            ) : null}
            {mainDog ? (
              <View style={styles.dogRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${mainDog.name} 프로필 사진`} onPress={openProfile} style={({ pressed }) => pressed && styles.pressed}>
                  <DogAvatar dog={mainDog} size={profilePhotoSize} iconSize={30} />
                </Pressable>
                <View style={styles.dogDetails}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${mainDog.name} 프로필 수정`} accessibilityHint={dogSummary(mainDog)} onPress={openProfile} style={({ pressed }) => [styles.dogLink, pressed && styles.pressed]}>
                    <View style={styles.dogCopy}>
                      <Text numberOfLines={1} style={styles.dogName}>{mainDog.name}</Text>
                      <Text numberOfLines={1} style={styles.detailText}>{dogSummary(mainDog)}</Text>
                    </View>
                    <View style={styles.editIcon}>
                      <Ionicons name="create-outline" size={19} color={colors.inkSoft} />
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${mainDog.name} 건강 기록`} onPress={openHealth} style={({ pressed }) => [styles.healthButton, pressed && styles.pressed]}>
                    <View style={styles.healthCopy}>
                      <Ionicons name="heart-outline" size={18} color={colors.health} />
                      <Text style={styles.healthLabel}>건강 기록</Text>
                    </View>
                    <Ionicons name="chevron-forward-outline" size={15} color={colors.health} />
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.walkSection}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${weather.title}. ${weather.body}`} onPress={openWalkTime} style={({ pressed }) => [styles.weather, position && { minHeight: weatherMinHeight }, pressed && styles.pressed]}>
              <View style={styles.weatherIcon}>
                {walkTimes
                  ? <WeatherIcon sky={walkTimes.current.sky} precipitation={walkTimes.current.precipitation} size={28} />
                  : <Ionicons name="partly-sunny-outline" size={28} color={colors.inkSoft} />}
              </View>
              <View style={styles.rowCopy}>
                <Text numberOfLines={2} style={styles.rowTitle}>{weather.title}</Text>
                <Text numberOfLines={weatherDetailLines} style={styles.detailText}>{weather.body}</Text>
              </View>
              <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
            </Pressable>
            <AppButton icon="paw" label={walkInProgress ? '산책 이어서 기록하기' : '산책 시작하기'} onPress={() => navigation.navigate('Walk')} />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>오늘의 활동</Text>
              <Pressable accessibilityRole="button" style={styles.textButton} onPress={openHistory}><Text style={styles.link}>기록 보기</Text><Ionicons name="chevron-forward" size={14} color={colors.orange} /></Pressable>
            </View>
            {walks.data ? (
              <View style={styles.stats}>
                <Stat icon="footsteps-outline" value={formatDistance(stats.today.distanceMeters)} label="거리" />
                <View style={styles.statDivider} />
                <Stat icon="time-outline" value={formatDuration(stats.today.durationSeconds)} label="산책 시간" />
                <View style={styles.statDivider} />
                <Stat icon="flame-outline" value={todayKcal === null ? '체중 필요' : `${todayKcal} kcal`} label="강아지 칼로리" unavailable={todayKcal === null} />
              </View>
            ) : null}
            {walks.data ? <Text style={styles.kcalNote}>{KCAL_NOTE}</Text> : null}
            {walks.error || !walks.data ? <View style={styles.stateCard}><LoadState loading={!walks.error && walks.loading} error={walks.error} empty={!walks.loading && !walks.error && !walks.data} onRetry={reload} loadingText="산책 기록을 불러오는 중이에요" /></View> : null}
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>추천 산책 코스</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`추천 산책 코스 보기, ${courseTitle}`} onPress={openCourse} style={({ pressed }) => [styles.courseCard, pressed && styles.pressed]}>
              <View pointerEvents="none" style={styles.routePreview}>
                {previewPath ? (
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
                ) : courseLoading ? (
                  <View style={[StyleSheet.absoluteFill, styles.previewLoading]}><ActivityIndicator color={colors.orange} /></View>
                ) : <Image source={parkPhoto} style={styles.fillImage} resizeMode="cover" />}
                <View style={styles.courseTag}>
                  <Ionicons name="map-outline" size={15} color={colors.success} />
                  <Text style={styles.courseTagText}>{topCourse ? (topCourse.type === 'MY_ROUTE' ? '익숙한 길' : '맞춤 추천') : '우리 동네'}</Text>
                </View>
              </View>
              <View style={[styles.courseRow, position && { minHeight: courseRowMinHeight }]}>
                <View style={styles.rowCopy}>
                  <Text numberOfLines={2} style={styles.courseTitle}>{courseTitle}</Text>
                  <Text numberOfLines={1} style={styles.detailText}>{courseDetail}</Text>
                  {topCourse ? (
                    <View style={styles.courseMetrics}>
                      <CourseMetric icon="footsteps-outline" label={formatDistance(topCourse.distanceMeters)} />
                      <CourseMetric icon="time-outline" label={`약 ${topCourse.estimatedMinutes}분`} />
                    </View>
                  ) : null}
                </View>
                <View style={styles.courseArrow}><Ionicons name="chevron-forward-outline" size={20} color={colors.orange} /></View>
              </View>
            </Pressable>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>이번 주 활동</Text>
              <Pressable accessibilityRole="button" style={styles.textButton} onPress={openHistory}><Text style={styles.link}>자세히 보기</Text><Ionicons name="chevron-forward" size={14} color={colors.orange} /></Pressable>
            </View>
            {walks.data ? (
              <View style={styles.weekCard}>
                <View style={styles.weekSummary}>
                  <Text style={styles.weekHeadline}>{stats.weekTotal.count}회 산책</Text>
                  <View style={[styles.streak, stats.streak > 0 && styles.streakActive]}>
                    <WalkStreakFlame days={stats.streak} />
                    <Text style={styles.detailText}>{stats.streak}일 연속</Text>
                  </View>
                </View>
                <View style={styles.weekDays}>
                  {stats.week.map(({ day, count, dateKey }, index) => {
                    const selected = selectedDayIndex === index;
                    const walked = count > 0;

                    return (
                      <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}요일 산책 기록 보기`} accessibilityState={{ selected }} onPress={() => setSelectedDayIndex(index)} style={[styles.weekDay, selected && styles.weekDaySelected]}>
                        <Text style={[styles.dayLabel, selected && styles.dayLabelSelected]}>{day}</Text>
                        <View style={[styles.dayDot, walked && styles.dayDotActive, selected && (walked ? styles.dayDotSelectedActive : styles.dayDotSelected)]}>
                          {walked ? <Ionicons name="checkmark" size={16} color={colors.white} /> : <Text style={[styles.dayNumber, selected && styles.dayLabelSelected]}>{Number(dateKey.slice(-2))}</Text>}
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
                      <Text style={styles.detailText}>{selectedDay.count}회 · {formatDistance(selectedDay.distanceMeters)} · {formatDuration(selectedDay.durationSeconds)}{selectedKcal === null ? '' : ` · 강아지 ${selectedKcal}kcal`}</Text>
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
      <Text numberOfLines={1} style={styles.courseMetricText}>{label}</Text>
    </View>
  );
}

function Stat({ icon, value, label, unavailable = false }: { icon: ComponentProps<typeof Ionicons>['name']; value: string; label: string; unavailable?: boolean }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.stat}>
      <View style={[styles.statValueSlot, { minHeight: Math.ceil(24 * fontScale) }]}>
        <Text accessibilityLabel={value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.statValue, value.length > 6 && styles.statValueCompact, unavailable && styles.statUnavailable]}>{value}</Text>
      </View>
      <View style={styles.statLabelRow}><Ionicons name={icon} size={16} color={colors.inkSoft} /><Text numberOfLines={1} style={styles.statLabel}>{label}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ivory },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.section },
  content: { alignSelf: 'center', gap: spacing.lg, maxWidth: 560, width: '100%' },
  header: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', minHeight: 36 },
  pressed: { opacity: 0.75 },
  welcome: { backgroundColor: colors.orangeTint, borderColor: colors.orangeLine, borderWidth: 1, borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  intro: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xs },
  introCopy: { flex: 1, gap: 2 },
  date: { ...typography.body, color: colors.ink, flexShrink: 1, fontVariant: ['tabular-nums'], fontWeight: '700', textAlign: 'right' },
  greetingEyebrow: { ...typography.label, color: colors.orangeDeep, fontWeight: '700' },
  greetingTitle: { ...typography.display, color: colors.ink, fontSize: 24, lineHeight: 31, letterSpacing: -0.5 },
  mascotScene: { alignItems: 'center', justifyContent: 'center' },
  dogPicker: { flexGrow: 0 },
  dogTabs: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  dogTab: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.white, borderColor: colors.orangeLine, borderWidth: 1, minHeight: 40 },
  dogTabSelected: { backgroundColor: colors.orange, borderColor: colors.orange },
  dogTabLabel: { ...typography.label, color: colors.inkSoft, fontWeight: '700', maxWidth: 100 },
  dogTabLabelSelected: { color: colors.white, fontWeight: '700' },
  dogRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, backgroundColor: colors.white, borderColor: colors.orangeLine, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  dogDetails: { flex: 1, minWidth: 0, gap: spacing.xs },
  dogLink: { alignItems: 'center', minWidth: 0, flexDirection: 'row', gap: spacing.xs, minHeight: 44 },
  dogCopy: { alignItems: 'flex-start', flex: 1, minWidth: 0, gap: 2 },
  dogName: { ...typography.heading, color: colors.ink, fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
  editIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.ivorySoft },
  healthButton: { alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.sm, backgroundColor: colors.healthSoft, borderRadius: radius.md },
  healthCopy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 },
  healthLabel: { ...typography.label, color: colors.health, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  fillImage: { ...StyleSheet.absoluteFill, height: '100%', width: '100%' },
  walkSection: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.xl, borderWidth: 1, gap: spacing.md, padding: spacing.md },
  weather: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 48 },
  weatherIcon: { alignItems: 'center', height: 44, justifyContent: 'center', width: 36 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...typography.body, color: colors.ink, fontWeight: '700' },
  detailText: { ...typography.label, color: colors.inkSoft, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  section: { gap: spacing.sm },
  sectionHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between' },
  sectionTitle: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  textButton: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 2, minHeight: 44 },
  link: { ...typography.label, color: colors.orange, fontSize: 13, lineHeight: 18 },
  courseCard: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden' },
  routePreview: { backgroundColor: colors.ivorySoft, height: 124, overflow: 'hidden' },
  previewLoading: { alignItems: 'center', justifyContent: 'center' },
  courseRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 72, padding: spacing.md },
  courseTitle: { ...typography.heading, color: colors.ink, fontSize: 17, lineHeight: 23 },
  courseTag: { position: 'absolute', top: spacing.md, left: spacing.md, flexDirection: 'row', gap: spacing.xs, alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: spacing.sm },
  courseTagText: { ...typography.label, color: colors.success, fontWeight: '700' },
  courseArrow: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.orangeSoft, width: 36, height: 36 },
  courseMetrics: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  courseMetric: { alignItems: 'center', flexDirection: 'row', flexShrink: 1, minWidth: 0, gap: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.ivorySoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  courseMetricText: { ...typography.label, color: colors.ink, flexShrink: 1 },
  stats: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.xs, backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: radius.xl, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm },
  statDivider: { width: 1, height: 36, alignSelf: 'center', backgroundColor: colors.line },
  stat: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  statValueSlot: { alignSelf: 'stretch', justifyContent: 'center' },
  statValue: { ...typography.heading, color: colors.ink, fontVariant: ['tabular-nums'], fontSize: 20, lineHeight: 24, textAlign: 'center' },
  statValueCompact: { fontSize: 16 },
  statUnavailable: { fontSize: 13, fontWeight: '600', color: colors.inkFaint },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  statLabel: { ...typography.label, color: colors.inkSoft, fontWeight: '400', textAlign: 'center' },
  kcalNote: { ...typography.caption, color: colors.inkSoft, textAlign: 'center' },
  stateCard: { borderRadius: radius.lg, backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1 },
  weekCard: { backgroundColor: colors.ivorySoft, borderColor: colors.line, borderWidth: 1, borderRadius: radius.xl, gap: spacing.md, padding: spacing.lg },
  weekSummary: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  weekHeadline: { ...typography.heading, color: colors.ink },
  streak: { alignItems: 'center', backgroundColor: colors.ivorySoft, flexDirection: 'row', gap: 2, paddingRight: spacing.sm, borderRadius: radius.pill },
  streakActive: { backgroundColor: colors.orangeSoft },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', flex: 1, gap: spacing.xs, minHeight: 52, paddingVertical: spacing.xs, borderRadius: radius.md },
  weekDaySelected: { backgroundColor: colors.orangeSoft },
  dayLabel: { ...typography.label, color: colors.inkSoft },
  dayLabelSelected: { color: colors.orange, fontWeight: '800' },
  dayDot: { alignItems: 'center', backgroundColor: colors.ivory, borderRadius: radius.pill, height: 28, justifyContent: 'center', width: 28 },
  dayDotActive: { backgroundColor: colors.success },
  dayDotSelected: { backgroundColor: colors.white, borderColor: colors.orange, borderWidth: 1 },
  dayDotSelectedActive: { backgroundColor: colors.orange },
  dayNumber: { ...typography.label, color: colors.inkSoft },
  dayDetail: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  weekFooter: { borderTopColor: colors.line, borderTopWidth: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between', paddingTop: spacing.md },
  metricStrong: { color: colors.ink, fontWeight: '800' },
});
