import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { courseService } from '../../api/course/courseService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { FilterChips } from '../../components/FilterChips';
import { LoadState } from '../../components/LoadState';
import { NaverWebMap } from '../../components/map/NaverWebMap';
import { FACILITY_MARKER_STYLE } from '../../components/map/naverMapHtml';
import { Screen } from '../../components/Screen';
import { useApproxLocation } from '../../hooks/useApproxLocation';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useIsFocused } from '@react-navigation/native';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { Course, CourseType } from '../../types/course';
import { formatDistance } from '../../utils/geo';

// 맞춤 산책 코스: 주변 공원(공공데이터)과 내가 걸었던 길 중 목표 시간에 맞는 코스. 고르면 지도에 표시
export function CourseScreen({ navigation, route }: RootScreenProps<'Course'>) {
  const minutes = route.params?.minutes;
  // 추천 목록은 홈과 같은 대략적 위치로 조회한다. 정밀 GPS가 안 잡혀도
  // 추천 자체는 실행하고, 지도 위 내 위치만 실시간 GPS로 표시한다.
  const location = useApproxLocation();
  const isFocused = useIsFocused();
  const liveLocation = useCurrentLocation(isFocused && location.status === 'granted');
  const position = location.location;
  const [expanded, setExpanded] = useState(false);
  const recommendation = useAsyncData(
    () => (position ? courseService.recommend(position, minutes, expanded) : Promise.resolve(null)),
    [position?.latitude, position?.longitude, minutes, expanded],
  );
  const data = recommendation.data;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [category, setCategory] = useState<CourseType | undefined>();
  const allCourses = data?.courses;
  const courses = useMemo(() => (allCourses ?? []).filter(course => !category || course.type === category), [allCourses, category]);
  const selected = courses.find((course) => course.id === selectedId) ?? courses[0] ?? null;

  const markers = useMemo(
    () => courses.map((course, index) => ({ id: index, latitude: course.latitude, longitude: course.longitude, category: course.type })),
    [courses],
  );
  // 내 경로는 걸었던 좌표, 공원은 걷는 길(TMAP). 서버가 걷는 길을 못 받았으면 공원까지 직선
  const routeLine = useMemo(() => {
    if (!selected || !position) return [];
    if (selected.path.length > 1) return selected.path;
    return [position, { latitude: selected.latitude, longitude: selected.longitude }];
  }, [selected, position]);
  const myLocation = useMemo(
    () => liveLocation ?? (position ? { ...position, accuracy: null, timestamp: 0 } : null),
    [position, liveLocation],
  );

  let body;
  if (location.status === 'denied' || location.status === 'error') {
    body = (
      <AppCard>
        <Text style={styles.body}>{location.status === 'denied' ? '위치를 허용하면 내 주변 공원과 전에 걸었던 길로 코스를 추천해 드려요.' : '현재 위치를 확인하지 못했어요.'}</Text>
        <View style={styles.actionSpacing}>
          <AppButton label={location.status === 'denied' ? '위치 허용하기' : '다시 시도'} variant="secondary" onPress={location.status === 'denied' ? location.request : location.refresh} />
        </View>
      </AppCard>
    );
  } else if (!data || !position || recommendation.loading || recommendation.error) {
    body = <LoadState fill loading={recommendation.loading || !position} error={recommendation.error} onRetry={recommendation.reload} loadingText={!position ? '현재 위치를 확인하는 중이에요' : '맞춤 코스를 찾는 중이에요'} />;
  } else {
    body = (
      <>
        <Text style={styles.target}>
          목표 {data.targetMinutes}분 · 약 {formatDistance(data.targetMeters)}
          {minutes ? ' (날씨를 반영한 권장 시간)' : ' (평소 산책 시간)'}
        </Text>
        {expanded ? <Text style={styles.rangeHint}>넓은 범위에서 찾고 있어요. 조금 먼 코스는 거리와 이동 시간을 확인해 주세요.</Text> : null}
        <FilterChips<CourseType> options={[{ value: undefined, label: '전체' }, { value: 'PARK', label: '공원' }, { value: 'MY_ROUTE', label: '내가 걸었던 길' }]} value={category} onChange={value => { setCategory(value); setSelectedId(null); }} />
        <View style={styles.mapCard}>
          <NaverWebMap
            style={styles.map}
            initialCamera={{ latitude: position.latitude, longitude: position.longitude, zoom: 15 }}
            myLocation={myLocation}
            follow={false}
            facilities={markers}
            onFacilityPress={(index) => setSelectedId(courses[index]?.id ?? null)}
            route={routeLine}
            fitRoute
          />
        </View>
        {courses.length === 0 ? (
          <View style={styles.emptyCourses}>
            <LoadState empty emptyText={category === 'MY_ROUTE' ? '추천할 산책 기록이 없어요' : '근처에서 추천 코스를 찾지 못했어요'} description={category === 'MY_ROUTE' ? '다른 카테고리나 지도에서 주변 시설을 둘러보세요.' : expanded ? '넓힌 범위(3km)에서도 공원을 찾지 못했어요. 지도 탭에서 가까운 시설을 둘러보세요.' : '가까운 공원이 없어요. 검색 범위를 조금 넓혀볼 수 있어요.'} icon="map-outline" />
            {category !== 'MY_ROUTE' && !expanded ? <AppButton label="검색 범위 넓혀 보기" icon="search-outline" variant="outline" onPress={() => { setSelectedId(null); setExpanded(true); }} /> : null}
            {category !== 'MY_ROUTE' && expanded ? <AppButton label="다시 검색하기" variant="outline" onPress={recommendation.reload} /> : null}
          </View>
        ) : courses.map((course, index) => (
          <View key={course.id} style={styles.courseItem}>
            <CourseCard course={course} rank={allCourses?.findIndex(item => item.id === course.id) ?? index} selected={course.id === selected?.id} onPress={() => setSelectedId(course.id)} />
            {course.id === selected?.id ? <AppButton label="선택한 코스 지도에서 보기" icon="map-outline" variant="secondary" onPress={() => navigation.navigate('CourseMap', { guide: { title: course.title, distanceMeters: course.distanceMeters, estimatedMinutes: course.estimatedMinutes, path: routeLine }, destination: { latitude: course.latitude, longitude: course.longitude }, type: course.type, address: course.address, estimated: course.path.length < 2 })} /> : null}
          </View>
        ))}
        <Text style={styles.source}>
          공원 정보: 전국도시공원정보표준데이터(공공데이터포털). 공원까지 길은 TMAP 보행자 경로이고, '직선'으로 표시된 코스는 직선거리로 추정한 값이에요.
          일부 공원은 반려견 출입이 제한될 수 있으니 현장 안내를 확인해 주세요.
        </Text>
        <AppButton
          label={selected ? '이 코스로 산책 시작하기' : '산책 시작하기'}
          onPress={() =>
            navigation.navigate(
              'Walk',
              selected && routeLine.length > 1
                ? { guide: { title: selected.title, distanceMeters: selected.distanceMeters, estimatedMinutes: selected.estimatedMinutes, path: routeLine } }
                : undefined,
            )
          }
        />
      </>
    );
  }

  return (
    <Screen title="맞춤 산책 코스" onBack={navigation.goBack} fillContent>
      {body}
    </Screen>
  );
}

function CourseCard({ course, rank, selected, onPress }: { course: Course; rank: number; selected: boolean; onPress: () => void }) {
  const look = FACILITY_MARKER_STYLE[course.type];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.card, selected && styles.cardSelected]}>
      <View style={styles.cardHeader}>
        <View style={[styles.badge, { borderColor: look?.color ?? colors.line }]}><Text style={styles.badgeEmoji}>{look?.emoji ?? '🐾'}</Text></View>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>{rank === 0 ? '가장 잘 맞아요' : course.type === 'MY_ROUTE' ? '익숙한 길' : '추천 공원'}</Text>
          <Text style={styles.title}>{course.title}</Text>
          <Text style={styles.caption}>{course.subtitle}</Text>
        </View>
        <View style={styles.meta}>
          <Text style={styles.metaValue}>{formatDistance(course.distanceMeters)}</Text>
          <Text style={styles.caption}>왕복 약 {course.estimatedMinutes}분</Text>
        </View>
      </View>
      {course.reasons.map((reason) => (
        <View key={reason} style={styles.reasonRow}>
          <Ionicons name="checkmark-outline" size={12} color={colors.orange} />
          <Text style={styles.reason}>{reason}</Text>
        </View>
      ))}
      {selected && course.nearbyFacilities.length > 0 ? (
        <View style={styles.nearby}>
          {course.nearbyFacilities.map((facility) => (
            <Text key={facility.id} style={styles.nearbyItem}>
              {FACILITY_MARKER_STYLE[facility.category]?.emoji ?? '🐾'} {facility.name} · {formatDistance(facility.distanceMeters)}
            </Text>
          ))}
        </View>
      ) : null}
      {selected && course.address ? <Text style={styles.caption}>{course.address}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  courseItem: { gap: spacing.sm },
  body: { ...typography.body, color: colors.ink },
  actionSpacing: { marginTop: spacing.md },
  target: { ...typography.label, color: colors.inkSoft, backgroundColor: colors.ivorySoft, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  rangeHint: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  emptyCourses: { gap: spacing.sm },
  mapCard: { borderRadius: radius.xl, height: 236, overflow: 'hidden', borderColor: colors.line, borderWidth: 1 },
  map: { flex: 1 },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.xs, padding: spacing.lg },
  cardSelected: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xs },
  badge: { alignItems: 'center', backgroundColor: colors.white, borderRadius: 99, borderWidth: 2, height: 40, justifyContent: 'center', width: 40 },
  badgeEmoji: { fontSize: 18 },
  eyebrow: { ...typography.label, color: colors.orange },
  title: { ...typography.heading, color: colors.ink },
  caption: { ...typography.caption, color: colors.inkSoft },
  meta: { alignItems: 'flex-end' },
  metaValue: { ...typography.heading, color: colors.ink, fontVariant: ['tabular-nums'] },
  reasonRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  reason: { ...typography.body, color: colors.ink, flex: 1 },
  nearby: { backgroundColor: colors.white, borderRadius: radius.md, gap: 2, marginTop: spacing.xs, padding: spacing.sm },
  nearbyItem: { ...typography.caption, color: colors.ink },
  source: { ...typography.caption, color: colors.inkFaint },
});
