import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useIsFocused, type CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { facilityService } from '../../api/facility/facilityService';
import { photoPinService } from '../../api/map/photoPinService';
import { walkService } from '../../api/walk/walkService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { FacilityDetailSheet } from '../../components/map/FacilitySheets';
import { NaverWebMap } from '../../components/map/NaverWebMap';
import type { MapLatLng, MapMoveTo, MapViewport } from '../../components/map/naverMapCommon';
import { PhotoPinCreateSheet, PhotoPinDetailSheet } from '../../components/map/PhotoPinSheets';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { FACILITY_NOTICE_TEXT, useFacilitiesInView } from '../../hooks/useFacilitiesInView';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { FALLBACK_CENTER, useStartCamera } from '../../hooks/useStartCamera';
import type { RootScreenProps, RootTabParamList } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import { FACILITY_GROUPS, type FacilityGroup, type FacilitySummary } from '../../types/facility';
import type { PhotoPin, PickedPhoto } from '../../types/photoPin';
import { confirmAction, notify } from '../../utils/dialog';
import { formatDistance, formatDuration } from '../../utils/geo';
import { pickPhoto, type PhotoSource } from '../../utils/pickPhoto';
import { walkDateKey } from '../../utils/walkStats';

// 지도 확대 수준 (시작 위치는 지난번 내 위치, 없으면 서울시청 — useStartCamera)
const MAP_ZOOM = 15;
const EMPTY_ROUTE: MapLatLng[] = [];

type MapFilter = 'all' | 'photo' | 'facility' | 'walk';
type MapScreenProps = CompositeScreenProps<BottomTabScreenProps<RootTabParamList, '지도'>, RootScreenProps<'Tabs'>>;

export function MapScreen({ navigation, route }: MapScreenProps) {
  const isFocused = useIsFocused();
  const { status, request } = useLocationPermission();
  const hasLocation = status === 'granted';
  const [locationRefresh, setLocationRefresh] = useState(0);
  const myLocation = useCurrentLocation(hasLocation && isFocused, locationRefresh);
  const startCamera = useStartCamera(MAP_ZOOM);
  // 처음엔 내 위치를 따라가고, 지도를 직접 끌면 멈춤 → 내 위치 버튼으로 다시 켬
  const [follow, setFollow] = useState(true);
  const [filter, setFilter] = useState<MapFilter>('all');
  const showWalk = filter === 'walk';
  const [walkSelection, setWalkSelection] = useState<{ walkId: number } | null>(null);
  const pastWalk = useAsyncData(
    () => isFocused && walkSelection ? walkService.getDetail(walkSelection.walkId) : Promise.resolve(null),
    [isFocused, walkSelection],
  );
  const walk = showWalk && !pastWalk.loading && !pastWalk.error && pastWalk.data?.id === walkSelection?.walkId ? pastWalk.data : null;
  const walkRoute = useMemo(() => walk && walk.points.length > 1 ? walk.points.slice() : EMPTY_ROUTE, [walk]);
  let walkSummary = '경로를 불러오는 중이에요';
  if (pastWalk.error) {
    walkSummary = '경로를 불러오지 못했어요';
  } else if (walk) {
    const date = walkDateKey(walk).replaceAll('-', '.');
    walkSummary = walkRoute.length > 0
      ? `${date} · ${formatDistance(walk.distanceMeters)} · ${formatDuration(walk.durationSeconds)}`
      : `${date} · 기록된 경로가 없어요`;
  }

  const pins = useAsyncData(() => photoPinService.getMyPins(), []);
  // 사진 주소(서명)는 1시간 뒤 만료되므로 지도 탭에 돌아올 때마다 다시 불러옴 (첫 진입은 useAsyncData 가 처리)
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) pins.reload();
      focusedOnce.current = true;
    }, [pins.reload]),
  );
  const visiblePins = useMemo(() => (filter === 'all' || filter === 'photo' ? pins.data ?? [] : []), [filter, pins.data]);
  const showFacilities = filter === 'all' || filter === 'facility';

  // 친화시설: 지도가 멈출 때마다 보이는 범위 안의 시설을 불러옴
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [group, setGroup] = useState<FacilityGroup | undefined>(undefined);
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(null);
  const [moveTo, setMoveTo] = useState<MapMoveTo | null>(null);
  const recenter = () => {
    setFollow(true);
    setMoveTo(myLocation ? { latitude: myLocation.latitude, longitude: myLocation.longitude } : null);
    if (!myLocation || Date.now() - myLocation.timestamp > 15_000) setLocationRefresh(value => value + 1);
  };
  const { facilities, loading: facilityLoading, notice: facilityNotice } = useFacilitiesInView({
    enabled: showFacilities,
    viewport,
    categories: filter === 'facility' ? FACILITY_GROUPS.find((item) => item.value === group)?.categories : undefined,
  });

  // 시설 이름 검색 (지도 가운데에서 가까운 순)
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FacilitySummary[] | null>(null);
  const [searching, setSearching] = useState(false);

  const pickedWalkId = route.params?.walkId;
  useEffect(() => {
    if (pickedWalkId === undefined) return;
    setWalkSelection({ walkId: pickedWalkId });
    setFilter('walk');
    setFollow(false);
    setMoveTo(null);
    setQuery('');
    setSearchResults(null);
    navigation.setParams({ walkId: undefined });
  }, [navigation, pickedWalkId]);

  const searchFacilities = async () => {
    const keyword = query.trim();
    if (!keyword) return;
    Keyboard.dismiss();
    const center = viewport
      ? { latitude: (viewport.swLat + viewport.neLat) / 2, longitude: (viewport.swLng + viewport.neLng) / 2 }
      : myLocation ?? startCamera ?? FALLBACK_CENTER;
    setSearching(true);
    try {
      setSearchResults(await facilityService.search(keyword, center));
    } catch (e) {
      notify('검색하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setSearchResults(null);
  };

  const selectSearchResult = (facility: FacilitySummary) => {
    setSearchResults(null);
    setFollow(false);
    if (!showFacilities) setFilter('all');
    // 검색 결과가 지금 분류 칩에 안 맞으면 칩을 풀어서 마커가 보이게 함
    if (group && !FACILITY_GROUPS.find((item) => item.value === group)?.categories.includes(facility.category)) setGroup(undefined);
    setMoveTo({ latitude: facility.latitude, longitude: facility.longitude, zoom: 17 });
    setSelectedFacilityId(facility.id);
  };

  // 사진 핀 만들기: 버튼 누른 순간의 위치 → 사진 고르기 → 미리보기·메모 → 저장
  const [draft, setDraft] = useState<{ photo: PickedPhoto; latitude: number; longitude: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedPin, setSelectedPin] = useState<PhotoPin | null>(null);
  const [deleting, setDeleting] = useState(false);

  const startPhotoPin = () => {
    if (!myLocation) {
      notify('현재 위치를 확인하는 중이에요', '위치가 잡힌 뒤에 사진 핀을 남길 수 있어요.');
      return;
    }
    const { latitude, longitude } = myLocation;
    const pick = async (source: PhotoSource) => {
      const photo = await pickPhoto(source);
      if (photo) setDraft({ photo, latitude, longitude });
    };
    // 웹은 Alert 버튼이 동작하지 않아 바로 파일 선택
    if (Platform.OS === 'web') {
      pick('library');
      return;
    }
    Alert.alert('사진 핀 남기기', '지금 위치에 남길 사진을 골라주세요.', [
      { text: '사진 찍기', onPress: () => pick('camera') },
      { text: '앨범에서 선택', onPress: () => pick('library') },
      { text: '취소', style: 'cancel' },
    ]);
  };

  const savePhotoPin = async (memo: string) => {
    if (!draft) return;
    setSaving(true);
    try {
      const created = await photoPinService.createPin({ ...draft, memo: memo || undefined });
      pins.setData((current) => [created, ...(current ?? [])]);
      setDraft(null);
    } catch (e) {
      notify('사진 핀을 저장하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  // 사진 핀 목록에서 '지도에서 보기': 핀 목록을 받은 뒤 그 위치로 옮기고 상세를 연다
  const pickedPinId = route.params?.pinId;
  useEffect(() => {
    if (pickedPinId === undefined || pins.data === null) return;
    navigation.setParams({ pinId: undefined });
    const pin = pins.data.find((item) => item.id === pickedPinId);
    if (!pin) return;
    setFilter('photo');
    setFollow(false);
    setQuery('');
    setSearchResults(null);
    setMoveTo({ latitude: pin.latitude, longitude: pin.longitude, zoom: 17 });
    setSelectedPin(pin);
  }, [navigation, pickedPinId, pins.data]);

  const deletePhotoPin = (pin: PhotoPin) =>
    confirmAction({
      title: '사진 핀을 삭제할까요?',
      message: '삭제한 사진은 되돌릴 수 없어요.',
      confirmText: '삭제',
      destructive: true,
      onConfirm: async () => {
        setDeleting(true);
        try {
          await photoPinService.deletePin(pin.id);
          pins.setData((current) => (current ?? []).filter((item) => item.id !== pin.id));
          setSelectedPin(null);
        } catch (e) {
          notify('삭제하지 못했어요', e instanceof Error ? e.message : undefined);
        } finally {
          setDeleting(false);
        }
      },
    });

  return (
    <Screen title="산책 지도" compact edges={['top', 'left', 'right']} scroll={false}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={20} color={colors.inkSoft} />
        <TextInput
          accessibilityLabel="친화시설 검색"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={searchFacilities}
          placeholder="친화시설 이름을 검색해보세요"
          placeholderTextColor={colors.inkFaint}
          returnKeyType="search"
          style={styles.searchInput}
        />
        {searching ? <ActivityIndicator size="small" color={colors.inkSoft} /> : query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="검색어 지우기" hitSlop={8} onPress={clearSearch}>
            <Ionicons name="close-circle-outline" size={18} color={colors.inkFaint} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.mapRegion}>
        {searchResults && (
          <View style={styles.results}>
            {searchResults.length === 0 ? (
              <Text style={styles.resultEmpty}>'{query.trim()}' 검색 결과가 없어요.</Text>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.resultList}>
                {searchResults.map((facility) => (
                  <Pressable key={facility.id} accessibilityRole="button" onPress={() => selectSearchResult(facility)} style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}>
                    <Text style={styles.resultName} numberOfLines={1}>{facility.name}</Text>
                    <Text style={styles.resultBody} numberOfLines={1}>{facility.categoryLabel}{facility.address ? ` · ${facility.address}` : ''}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <Pressable accessibilityRole="button" onPress={() => setSearchResults(null)} style={styles.resultClose}>
              <Text style={styles.resultCloseText}>닫기</Text>
            </Pressable>
          </View>
        )}
        <View style={styles.filterBar}>
          <View style={styles.filters}>
            <Filter label="전체" active={filter === 'all'} onPress={() => setFilter('all')} />
            <Filter
              label={pins.data?.length ? `사진 핀 ${pins.data.length}` : '사진 핀'}
              active={filter === 'photo'}
              onPress={() => setFilter('photo')}
            />
            <Filter label="친화시설" active={filter === 'facility'} onPress={() => setFilter('facility')} />
            {showFacilities && facilities.length > 0 ? (
              <Text style={styles.facilityCount}>시설 {facilities.length}곳</Text>
            ) : null}
          </View>
          <Filter label="과거 산책" active={showWalk} onPress={() => navigation.navigate('WalkHistory', { pickForMap: true })} />
        </View>
        {filter === 'facility' && (
          <View style={styles.groups}>
            <GroupChip label="전체" active={group === undefined} onPress={() => setGroup(undefined)} />
            {FACILITY_GROUPS.map((item) => (
              <GroupChip key={item.value} label={item.label} active={group === item.value} onPress={() => setGroup(item.value)} />
            ))}
          </View>
        )}
        {showWalk && (
          <View style={styles.walkSummary}>
            <Ionicons name="footsteps-outline" size={16} color={colors.inkSoft} />
            <Text accessibilityLiveRegion="polite" style={styles.walkSummaryText}>{walkSummary}</Text>
            {pastWalk.error ? (
              <Pressable accessibilityRole="button" onPress={pastWalk.reload} hitSlop={8}>
                <Text style={styles.walkRetry}>다시 시도</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        <View style={styles.mapCard}>
          {/* 시작 위치(지난번 내 위치)를 읽은 뒤에 지도를 만든다. 지도는 처음 만들 때만 시작 위치를 읽음 */}
          {startCamera ? <NaverWebMap
            style={styles.map}
            initialCamera={startCamera}
            myLocation={myLocation}
            follow={follow}
            onUserGesture={() => { setFollow(false); setMoveTo(null); }}
            route={walkRoute}
            fitRoute={showWalk}
            showRouteEndpoints={showWalk}
            photoPins={visiblePins}
            onPhotoPinPress={(pinId) => setSelectedPin(pins.data?.find((pin) => pin.id === pinId) ?? null)}
            facilities={facilities}
            onFacilityPress={setSelectedFacilityId}
            onCameraIdle={setViewport}
            moveTo={moveTo}
          /> : <View style={styles.mapLoading}><ActivityIndicator color={colors.orange} /></View>}
          {showFacilities && (facilityLoading || facilityNotice) && (
            <View style={styles.facilityNotice} pointerEvents="none">
              {facilityLoading ? <ActivityIndicator size="small" color={colors.inkSoft} /> : null}
              <Text style={styles.facilityNoticeText}>
                {facilityLoading ? '친화시설을 불러오는 중' : FACILITY_NOTICE_TEXT[facilityNotice!]}
              </Text>
            </View>
          )}
          {pins.error && !showWalk && (
            <Pressable style={styles.pinError} onPress={pins.reload} accessibilityRole="button">
              <Text style={styles.pinErrorText}>사진 핀을 불러오지 못했어요 · 다시 시도</Text>
            </Pressable>
          )}
          {hasLocation && (
            <Pressable
              style={styles.locationButton}
              onPress={recenter}
              accessibilityRole="button"
              accessibilityLabel="내 위치로 이동"
            >
              <Ionicons
                name={follow ? 'locate-outline' : 'navigate-outline'}
                size={22}
                color={follow ? colors.orange : colors.inkSoft}
              />
            </Pressable>
          )}
          {hasLocation && (
            <Pressable
              style={styles.addPinButton}
              onPress={startPhotoPin}
              accessibilityRole="button"
              accessibilityLabel="사진 남기기"
            >
              <Ionicons name="camera-outline" size={22} color={colors.white} />
              <Text style={styles.addPinText}>사진 남기기</Text>
            </Pressable>
          )}
          {!showWalk && (status === 'denied' || status === 'blocked') && (
            <View style={styles.banner}>
              <AppCard>
                <Text style={styles.bannerText}>위치를 사용하지 않아 기본 위치(서울시청)를 보여주고 있어요.</Text>
                <View style={styles.bannerButton}>
                  <AppButton
                    label={status === 'blocked' ? '설정에서 허용하기' : '위치 사용하기'}
                    // blocked 면 앱에서 다시 물어볼 수 없으니 설정 화면으로 보냄
                    onPress={() => (status === 'blocked' ? Linking.openSettings() : request())}
                  />
                </View>
              </AppCard>
            </View>
          )}
        </View>
      </View>

      <PhotoPinCreateSheet photo={draft?.photo ?? null} saving={saving} onCancel={() => setDraft(null)} onSave={savePhotoPin} />
      <PhotoPinDetailSheet pin={selectedPin} deleting={deleting} onClose={() => setSelectedPin(null)} onDelete={deletePhotoPin} />
      <FacilityDetailSheet facilityId={selectedFacilityId} onClose={() => setSelectedFacilityId(null)} />
    </Screen>
  );
}

function GroupChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.groupChip, active && styles.groupChipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.groupChipText, active && styles.groupChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Filter({ label, active = false, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      style={[styles.filter, active && styles.filterActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mapRegion: { flex: 1, gap: spacing.sm, minHeight: 0 },
  mapLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  search: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  searchInput: { color: colors.ink, flex: 1, padding: 0, ...typography.body },
  results: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, elevation: 4, left: 0, overflow: 'hidden', position: 'absolute', right: 0, shadowColor: colors.shadow, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 8, top: 0, zIndex: 2 },
  resultList: { maxHeight: 176 },
  result: { borderBottomColor: colors.line, borderBottomWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  resultPressed: { backgroundColor: colors.ivory },
  resultName: { color: colors.ink, ...typography.label },
  resultBody: { color: colors.inkSoft, marginTop: 2, ...typography.caption },
  resultEmpty: { color: colors.inkSoft, padding: spacing.md, ...typography.body },
  resultClose: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm },
  resultCloseText: { color: colors.inkSoft, ...typography.label },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, backgroundColor: colors.ivorySoft, borderRadius: radius.md, paddingHorizontal: spacing.xs },
  groupChip: { alignItems: 'center', borderRadius: radius.pill, flexGrow: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  groupChipActive: { backgroundColor: colors.orangeTint },
  groupChipText: { color: colors.inkSoft, ...typography.label },
  groupChipTextActive: { color: colors.orangeDeep, fontWeight: '700' },
  facilityNotice: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: 99, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, position: 'absolute', top: spacing.md + 50 },
  facilityNoticeText: { color: colors.inkSoft, ...typography.caption },
  filterBar: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  filters: { alignItems: 'center', flexDirection: 'row', flexShrink: 1, flexWrap: 'wrap', gap: spacing.xs },
  filter: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  filterActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  filterText: { color: colors.inkSoft, ...typography.label, fontSize: 13, lineHeight: 18 },
  filterTextActive: { color: colors.white },
  facilityCount: { ...typography.caption, color: colors.inkSoft },
  walkSummary: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, minHeight: 32, paddingHorizontal: spacing.xs },
  walkSummaryText: { ...typography.label, color: colors.ink, flex: 1 },
  walkRetry: { ...typography.label, color: colors.orange },
  // 남은 세로 공간을 지도가 채우도록 flex: 1 (Screen scroll={false})
  mapCard: { flex: 1, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  map: { flex: 1 },
  locationButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, height: 44, justifyContent: 'center', position: 'absolute', right: spacing.md, top: spacing.md, width: 44 },
  addPinButton: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: 99, bottom: spacing.md, elevation: 3, flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, position: 'absolute', right: spacing.md, shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4 },
  addPinText: { color: colors.white, ...typography.label },
  pinError: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: 99, borderWidth: 1, left: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, position: 'absolute', top: spacing.md },
  pinErrorText: { color: colors.danger, ...typography.caption },
  banner: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md },
  bannerText: { ...typography.body, color: colors.ink },
  bannerButton: { marginTop: spacing.md },
});
