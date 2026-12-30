import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, AppState, Easing, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { usePreventRemove } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { photoPinService } from '../../api/map/photoPinService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { Screen } from '../../components/Screen';
import { FacilityDetailSheet } from '../../components/map/FacilitySheets';
import { NaverWebMap } from '../../components/map/NaverWebMap';
import type { MapMoveTo, MapViewport } from '../../components/map/naverMapCommon';
import { PhotoPinCreateSheet, Sheet } from '../../components/map/PhotoPinSheets';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { FACILITY_NOTICE_TEXT, useFacilitiesInView } from '../../hooks/useFacilitiesInView';
import { syncWalkReminder } from '../../hooks/useWalkReminderSync';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { useStartCamera } from '../../hooks/useStartCamera';
import { useWalkRecorder } from '../../hooks/useWalkRecorder';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { useDogs, useSelectedDog } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import { DEFAULT_FACILITY_CATEGORIES } from '../../types/facility';
import type { PhotoPin, PickedPhoto } from '../../types/photoPin';
import type { Dog } from '../../types/dog';
import { confirmAction, notify } from '../../utils/dialog';
import { dogSummary, withJosa } from '../../utils/format';
import { formatClock, formatDistance } from '../../utils/geo';
import { MIN_COUNTED_WALK_METERS, participantLabel } from '../../utils/walkStats';
import { pickPhoto, type PhotoSource } from '../../utils/pickPhoto';

// 지도 확대 수준 (시작 위치는 지난번 내 위치, 없으면 서울시청 — useStartCamera)
const MAP_ZOOM = 16;
const KEEP_AWAKE_TAG = 'walk-recording';
// 이보다 짧게 걸었으면 실수로 시작한 산책일 수 있어 저장할지 묻는다
// 안내선을 닫을 때 지도에서 지우려고 빈 배열을 보냄 (매번 새 배열이면 다시 그리므로 상수)
const EMPTY_GUIDE: { latitude: number; longitude: number }[] = [];
// 산책 중에는 지도가 내 위치를 따라 계속 움직이므로, 이만큼 이동했을 때만 친화시설을 다시 조회
const FACILITY_REFETCH_METERS = 200;
// 보이는 범위보다 한 변마다 절반씩 넓게 조회해서, 다시 조회하기 전까지 가장자리 시설이 비지 않게
const FACILITY_PADDING = 0.5;

// 산책 중 화면: 실시간 경로·거리·시간, 사진 핀 남기기, 종료/취소.
// 화면을 꺼도 기록이 이어진다 (store/walkTracking). 웹·Expo Go 는 화면이 켜져 있을 때만 기록한다
export function WalkScreen({ navigation, route }: RootScreenProps<'Walk'>) {
  // 코스 추천에서 고른 코스. 지도에 안내선으로 보여 주고, 닫으면 안내선 없이 기록만
  const [guide, setGuide] = useState(route.params?.guide ?? null);
  const selectedDog = useSelectedDog();
  const { dogs } = useDogs();
  const [pickedDogIds, setPickedDogIds] = useState<number[]>(() => selectedDog ? [selectedDog.id] : []);
  // 한 마리뿐이면 기존처럼 바로 카운트다운. 여러 마리는 사용자 확인 전까지 시작하지 않는다.
  const [confirmedDogIds, setConfirmedDogIds] = useState<number[] | null>(() => (dogs?.length ?? 0) > 1 ? null : pickedDogIds);
  const { status, request } = useLocationPermission();
  const hasLocation = status === 'granted';
  const [locationRefresh, setLocationRefresh] = useState(0);
  const location = useCurrentLocation(hasLocation, locationRefresh);
  const startCamera = useStartCamera(MAP_ZOOM);
  const recorder = useWalkRecorder({ enabled: hasLocation, location, dogIds: confirmedDogIds ?? pickedDogIds });
  // 진행 중인 산책을 이어갈 때에는 선택 화면을 건너뛰고 서버에 저장된 동반 반려견을 표시한다.
  const participants = recorder.walkDogs ?? (confirmedDogIds ?? pickedDogIds).map(id => ({ id, name: dogs?.find(dog => dog.id === id)?.name ?? null }));
  const dogName = participantLabel(participants, dogs);
  const [follow, setFollow] = useState(true);
  const [moveTo, setMoveTo] = useState<MapMoveTo | null>(null);

  // 주변 친화시설: 경로가 가려지지 않게 기본은 끄고, 버튼으로 켤 때만 조회·표시
  const [showFacilities, setShowFacilities] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState<number | null>(null);
  const facilityView = useFacilitiesInView({
    enabled: showFacilities,
    viewport,
    categories: DEFAULT_FACILITY_CATEGORIES,
    refetchDistanceMeters: FACILITY_REFETCH_METERS,
    padding: FACILITY_PADDING,
  });

  // 이번 산책 중 남긴 사진 핀 (이어하기면 이미 남긴 것도 불러옴)
  const [walkPins, setWalkPins] = useState<PhotoPin[]>([]);
  const [draft, setDraft] = useState<{ photo: PickedPhoto; latitude: number; longitude: number } | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    if (!recorder.walkId || !recorder.resumed) return;
    photoPinService.getMyPins()
      .then((pins) => setWalkPins(pins.filter((pin) => pin.walkId === recorder.walkId)))
      .catch(() => {});
  }, [recorder.walkId, recorder.resumed]);

  // 종료(→ 결과 화면)·취소(→ 이전 화면)가 끝나 화면을 떠나는 중이면 뒤로가기를 막지 않는다
  const [leaving, setLeaving] = useState<{ to: 'result'; walkId: number } | { to: 'back' } | null>(null);
  // 거의 걷지 않고 끝내려 할 때 저장할지 묻는 창
  const [askingShort, setAskingShort] = useState(false);
  const busy = recorder.phase === 'ending';
  const cancelBeforeStart = () => {
    if (recorder.cancelStart()) setLeaving({ to: 'back' });
  };

  const finish = async () => {
    try {
      const finished = await recorder.end();
      // 오늘 산책했으니 오늘 알림은 뺀다
      syncWalkReminder(participants[0]?.name ?? dogs?.find(dog => dog.id === participants[0]?.id)?.name, participants[0]?.id);
      if (finished) setLeaving({ to: 'result', walkId: finished.id });
    } catch (e) {
      notify('산책을 저장하지 못했어요', `${e instanceof Error ? e.message : ''}\n기록은 그대로 있으니 잠시 후 다시 눌러주세요.`);
    }
  };

  const discard = async () => {
    try {
      await recorder.cancel();
      setLeaving({ to: 'back' });
    } catch (e) {
      notify('산책을 취소하지 못했어요', e instanceof Error ? e.message : undefined);
    }
  };

  // leaving 이 반영돼 usePreventRemove 가 꺼진 다음 렌더에서 이동해야 막히지 않는다
  useEffect(() => {
    if (!leaving) return;
    if (leaving.to === 'result') navigation.replace('WalkResult', { walkId: leaving.walkId });
    else navigation.goBack();
  }, [leaving, navigation]);

  const askFinish = () => {
    if (recorder.distanceMeters < MIN_COUNTED_WALK_METERS) {
      setAskingShort(true);
      return;
    }
    confirmAction({
      title: '산책을 마칠까요?',
      message: `${formatDistance(recorder.distanceMeters)} · ${formatClock(recorder.elapsedSeconds)} 걸었어요.`,
      confirmText: '종료하고 저장',
      cancelText: '계속 걷기',
      onConfirm: finish,
    });
  };

  const askDiscard = () =>
    confirmAction({
      title: '이번 산책 기록을 지울까요?',
      message: '경로와 시간이 저장되지 않아요. 남긴 사진 핀은 지도에 그대로 남아요.',
      confirmText: '기록 지우기',
      cancelText: '계속 걷기',
      destructive: true,
      // 취소는 결과 화면 없이 바로 이전 화면으로
      onConfirm: discard,
    });

  // 안드로이드 뒤로가기 등으로 나가려 할 때: 시작 전·실패 상태면 그냥 나가고, 기록 중이면 확인
  const recording = recorder.phase === 'recording' || recorder.phase === 'ending';

  // 화면을 끄면 기록이 끊기는 환경(웹·Expo Go)에서만 화면이 자동으로 꺼지지 않게 한다
  const screenMustStayOn = recording && recorder.background === false;
  useEffect(() => {
    if (!screenMustStayOn) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [screenMustStayOn]);

  usePreventRemove((recording || recorder.phase === 'countdown' || recorder.phase === 'starting') && !leaving, () => {
    if (recording && !busy) askFinish();
    else if (recorder.phase === 'countdown') cancelBeforeStart();
  });

  const startPhotoPin = () => {
    if (!location) {
      notify('현재 위치를 확인하는 중이에요', '위치가 잡힌 뒤에 사진 핀을 남길 수 있어요.');
      return;
    }
    const { latitude, longitude } = location;
    const pick = async (source: PhotoSource) => {
      const photo = await pickPhoto(source);
      if (photo) setDraft({ photo, latitude, longitude });
    };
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
    if (!draft || !recorder.walkId) return;
    setSavingPin(true);
    try {
      const created = await photoPinService.createPin({ ...draft, memo: memo || undefined, walkId: recorder.walkId });
      setWalkPins((current) => [created, ...current]);
      setDraft(null);
    } catch (e) {
      notify('사진 핀을 저장하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSavingPin(false);
    }
  };

  const withDog = dogName ? `${withJosa(dogName, '이와', '와')} 산책 중` : '산책 중';
  const showSelection = hasLocation && recorder.phase === 'countdown' && confirmedDogIds === null && !leaving;
  const showCountdown = hasLocation && recorder.phase === 'countdown' && confirmedDogIds !== null && !leaving;
  const showStarting = hasLocation && recorder.phase === 'starting';
  const showStartOverlay = showSelection || showCountdown || showStarting;

  return (
    <View style={styles.page}>
    <View style={styles.page} pointerEvents={showStartOverlay ? 'none' : 'auto'} accessibilityElementsHidden={showStartOverlay} importantForAccessibility={showStartOverlay ? 'no-hide-descendants' : 'auto'} aria-hidden={showStartOverlay}>
    <Screen
      title={recording ? '산책 중' : '산책 준비'}
      subtitle={recording ? (recorder.resumed ? `${withDog} · 이어서 기록하고 있어요` : withDog) : undefined}
      compact
      edges={['top', 'right', 'bottom', 'left']}
      scroll={false}
      headerRight={recording ? (
        <Pressable style={styles.discard} disabled={busy} onPress={askDiscard} accessibilityRole="button" accessibilityState={{ disabled: busy }} accessibilityLabel="산책 기록 지우기">
          <Ionicons name="trash-outline" size={16} color={colors.inkSoft} />
          <Text style={styles.discardLabel}>기록 삭제</Text>
        </Pressable>
      ) : null}
    >
      <View style={styles.stats}>
        <Stat label="시간" value={formatClock(recorder.elapsedSeconds)} />
        <View style={styles.divider} />
        <Stat label="거리" value={formatDistance(recorder.distanceMeters)} />
        <View style={styles.divider} />
        <Stat label="사진" value={`${walkPins.length}장`} secondary />
      </View>

      <View style={styles.mapCard}>
        {/* 시작 위치(지난번 내 위치)를 읽은 뒤에 지도를 만든다. 지도는 처음 만들 때만 시작 위치를 읽음 */}
        {startCamera && <NaverWebMap
          style={styles.map}
          initialCamera={startCamera}
          myLocation={location}
          follow={follow}
          onUserGesture={() => { setFollow(false); setMoveTo(null); }}
          moveTo={moveTo}
          route={recorder.route}
          guide={guide?.path ?? EMPTY_GUIDE}
          photoPins={walkPins}
          facilities={facilityView.facilities}
          onFacilityPress={setSelectedFacilityId}
          onCameraIdle={setViewport}
        />}
        {guide && (
          <View style={styles.guideBanner}>
            <Ionicons name="footsteps-outline" size={18} color={colors.inkSoft} />
            <View style={styles.guideText}>
              <Text style={styles.guideTitle} numberOfLines={1}>{guide.title}</Text>
              <Text style={styles.guideMeta}>
                {formatDistance(recorder.distanceMeters)} / 왕복 {formatDistance(guide.distanceMeters)} · 약 {guide.estimatedMinutes}분
              </Text>
            </View>
            <Pressable onPress={() => setGuide(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="코스 안내 닫기">
              <Ionicons name="close-outline" size={18} color={colors.inkSoft} />
            </Pressable>
          </View>
        )}
        <View pointerEvents="box-none" style={styles.mapControls}>
            {hasLocation && (
              <Pressable style={styles.mapButton} onPress={() => { setFollow(true); setMoveTo(location ? { latitude: location.latitude, longitude: location.longitude } : null); if (!location || Date.now() - location.timestamp > 15_000) setLocationRefresh(key => key + 1); }} accessibilityRole="button" accessibilityLabel="내 위치로 이동">
              <Ionicons name={follow ? 'locate-outline' : 'navigate-outline'} size={22} color={follow ? colors.orange : colors.inkSoft} />
            </Pressable>
          )}
          <Pressable
            style={[styles.mapButton, showFacilities && styles.facilityButtonActive]}
            onPress={() => setShowFacilities((current) => !current)}
            accessibilityRole="switch"
            accessibilityState={{ checked: showFacilities }}
            accessibilityLabel="주변 친화시설 보기"
          >
            <Ionicons name="storefront-outline" size={22} color={showFacilities ? colors.orange : colors.inkSoft} />
          </Pressable>
          {recorder.phase === 'recording' && (
            <Pressable style={[styles.mapButton, styles.photoButton]} onPress={startPhotoPin} accessibilityRole="button" accessibilityLabel="사진 핀 남기기">
              <Ionicons name="camera-outline" size={22} color={colors.ink} />
            </Pressable>
          )}
        </View>
        {showFacilities && (facilityView.loading || facilityView.notice) && (
          <View style={styles.facilityNotice} pointerEvents="none">
            {facilityView.loading ? <ActivityIndicator size="small" color={colors.inkSoft} /> : null}
            <Text style={styles.facilityNoticeText}>
              {facilityView.loading ? '친화시설을 불러오는 중' : FACILITY_NOTICE_TEXT[facilityView.notice!]}
            </Text>
          </View>
        )}
        {(status === 'denied' || status === 'blocked') && (
          <Overlay>
            <Text style={styles.overlayText}>산책 경로를 기록하려면 위치정보 동의와 위치 권한이 필요해요.</Text>
            <AppButton
              label={status === 'blocked' ? '설정에서 허용하기' : '위치 사용하기'}
              onPress={() => (status === 'blocked' ? Linking.openSettings() : request())}
            />
            <AppButton label="돌아가기" variant="ghost" onPress={navigation.goBack} />
          </Overlay>
        )}
        {hasLocation && recorder.phase === 'preparing' && (
          <Overlay>
            <ActivityIndicator color={colors.inkSoft} />
            <Text style={styles.overlayText}>산책을 준비하고 있어요</Text>
          </Overlay>
        )}
        {recorder.phase === 'failed' && (
          <Overlay>
            <Text style={styles.overlayText}>{recorder.error}</Text>
            <AppButton label="다시 시도" onPress={recorder.retry} />
            <AppButton label="돌아가기" variant="ghost" onPress={navigation.goBack} />
          </Overlay>
        )}
      </View>

      {recording && recorder.background !== null && (
        <Text style={styles.trackingNotice}>
          {recorder.background ? '화면을 꺼도 기록이 이어져요. 산책을 종료하면 위치 기록도 멈춰요.' : '화면을 끄거나 다른 앱을 쓰면 기록이 멈춰요. 화면을 켜 두세요.'}
        </Text>
      )}
      {recording && (
        <AppButton label={busy ? '저장하는 중…' : '산책 종료'} disabled={busy} onPress={askFinish} />
      )}

      <PhotoPinCreateSheet photo={draft?.photo ?? null} saving={savingPin} onCancel={() => setDraft(null)} onSave={savePhotoPin} />
      <Sheet visible={askingShort && recorder.phase === 'recording'} onClose={() => setAskingShort(false)}>
        <Text accessibilityRole="header" style={styles.shortTitle}>아직 {formatDistance(recorder.distanceMeters)}만 걸었어요</Text>
        <Text style={styles.shortBody}>저장하지 않으면 이번 산책의 경로와 시간은 지워져요. 남긴 사진 핀은 지도에 그대로 남아요. 저장해도 {MIN_COUNTED_WALK_METERS}m보다 짧은 산책은 횟수에 넣지 않아요.</Text>
        <AppButton label="계속 걷기" onPress={() => setAskingShort(false)} />
        <AppButton label="저장하지 않고 끝내기" variant="secondary" onPress={() => { setAskingShort(false); discard(); }} />
        <AppButton label="그래도 저장하기" variant="ghost" onPress={() => { setAskingShort(false); finish(); }} />
      </Sheet>
      <FacilityDetailSheet facilityId={selectedFacilityId} onClose={() => setSelectedFacilityId(null)} />
    </Screen>
    </View>
    {showSelection ? <WalkDogSelection dogs={dogs ?? []} selectedIds={pickedDogIds} onChange={setPickedDogIds} onCancel={cancelBeforeStart} onConfirm={() => {
      const validIds = pickedDogIds.filter(id => dogs?.some(dog => dog.id === id));
      if (validIds.length) setConfirmedDogIds(validIds);
    }} /> : null}
    {showCountdown ? <WalkStartCountdown onComplete={recorder.start} onCancel={cancelBeforeStart} /> : null}
    {showStarting ? (
      <CountdownFrame>
        <Ionicons name="footsteps-outline" size={54} color={colors.orangeSoft} />
        <Text style={styles.startingTitle}>산책 시작!</Text>
        <ActivityIndicator color={colors.ivory} />
      </CountdownFrame>
    ) : null}
    </View>
  );
}

function Stat({ label, value, secondary = false }: { label: string; value: string; secondary?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, secondary && styles.secondaryValue]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.overlay}>
      <AppCard>
        <View style={styles.overlayBody}>{children}</View>
      </AppCard>
    </View>
  );
}

const FRIEND_COUNTS = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

function WalkDogSelection({ dogs, selectedIds, onChange, onCancel, onConfirm }: { dogs: Dog[]; selectedIds: number[]; onChange: (ids: number[]) => void; onCancel: () => void; onConfirm: () => void }) {
  const allSelected = dogs.length > 0 && dogs.every(dog => selectedIds.includes(dog.id));
  const selectedNames = dogs.filter(dog => selectedIds.includes(dog.id)).map(dog => dog.name);
  const selectionLabel = selectedNames.length ? `함께할 친구: ${selectedNames.join(' · ')}` : '함께할 친구를 골라주세요';
  const startLabel = selectedIds.length
    ? FRIEND_COUNTS[selectedIds.length] ? `${FRIEND_COUNTS[selectedIds.length]} 친구와 산책 시작하기` : '선택한 친구들과 산책 시작하기'
    : '함께할 친구를 선택해 주세요';
  return (
    <View style={styles.selectionScreen} accessibilityViewIsModal>
      <Screen title="함께 산책할 반려견" subtitle="오늘 함께 걸을 친구를 선택해 주세요." onBack={onCancel} scroll={false} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.selectionHeader}>
          <Text numberOfLines={1} accessibilityLabel={selectionLabel} style={styles.selectionSummary}>{selectionLabel}</Text>
          <Pressable accessibilityRole="button" onPress={() => onChange(allSelected ? [] : dogs.map(dog => dog.id))} style={styles.selectAll}>
            <Text style={styles.selectAllText}>{allSelected ? '전체 해제' : '전체 선택'}</Text>
          </Pressable>
        </View>
        <ScrollView style={styles.selectionList} contentContainerStyle={styles.selectionContent} showsVerticalScrollIndicator={false}>
          {dogs.map(dog => {
            const selected = selectedIds.includes(dog.id);
            return (
              <Pressable key={dog.id} accessibilityRole="checkbox" accessibilityLabel={`${dog.name} 함께 산책`} accessibilityState={{ checked: selected }} onPress={() => onChange(selected ? selectedIds.filter(id => id !== dog.id) : [...selectedIds, dog.id])} style={[styles.selectionDog, selected && styles.selectionDogSelected]}>
                <DogAvatar dog={dog} size={48} iconSize={23} />
                <View style={styles.selectionCopy}>
                  <Text style={styles.selectionName}>{dog.name}</Text>
                  <Text style={styles.selectionMeta}>{dogSummary(dog)}</Text>
                </View>
                <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={selected ? colors.orange : colors.line} />
              </Pressable>
            );
          })}
        </ScrollView>
        <AppButton label={startLabel} icon="footsteps-outline" disabled={selectedIds.length === 0} onPress={onConfirm} />
        <AppButton label="취소" variant="ghost" onPress={onCancel} />
      </Screen>
    </View>
  );
}

// 위치 수신은 기존대로 계속 진행하고, 새 산책의 서버 기록은 3초 뒤에 시작한다.
function WalkStartCountdown({ onComplete, onCancel }: { onComplete: () => void; onCancel: () => void }) {
  const [seconds, setSeconds] = useState(3);
  const activeRef = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [active, setActive] = useState(activeRef.current);
  const finished = useRef(false);
  const motion = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let mounted = true;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => {});
    return () => { mounted = false; listener.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      motion.setValue(1);
      return;
    }
    motion.setValue(0);
    const animation = Animated.timing(motion, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [seconds, motion, reduceMotion]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      activeRef.current = state === 'active';
      setActive(activeRef.current);
      // 앱을 다시 열었을 때 3초부터 세어, 화면 밖에서 자동 시작하지 않는다.
      if (!activeRef.current) setSeconds(3);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || finished.current) return;
    const timer = setTimeout(() => {
      if (finished.current || !activeRef.current) return;
      if (seconds > 1) setSeconds(seconds - 1);
      else {
        finished.current = true;
        onComplete();
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [active, seconds, onComplete]);

  return (
    <CountdownFrame>
      <View style={styles.countdownBadge}>
        <Ionicons name="footsteps-outline" size={18} color={colors.orangeSoft} />
        <Text style={styles.countdownBadgeLabel}>산책 준비</Text>
      </View>
      <Animated.Text accessibilityLiveRegion="polite" accessibilityLabel={`${seconds}초 후 시작`} style={[styles.countdownNumber, { opacity: motion.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scale: motion.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>{seconds}</Animated.Text>
      <View style={styles.countdownProgress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[3, 2, 1].map(number => <View key={number} style={[styles.progressSegment, seconds <= number && styles.progressSegmentActive]} />)}
      </View>
      <Text style={styles.countdownTitle}>곧 산책을 시작해요</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="취소" onPress={() => {
        if (finished.current) return;
        finished.current = true;
        onCancel();
      }} style={({ pressed }) => [styles.countdownCancel, pressed && styles.countdownCancelPressed]}>
        <Ionicons name="close-outline" size={20} color={colors.ivory} />
        <Text style={styles.countdownCancelLabel}>취소</Text>
      </Pressable>
    </CountdownFrame>
  );
}

// 지도는 뒤에서 계속 준비하되, 카운트다운 동안에는 숫자와 취소에 집중할 수 있게 덮는다.
function CountdownFrame({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.countdownScreen} edges={['top', 'bottom', 'left', 'right']} accessibilityViewIsModal>
      <StatusBar style="light" />
      <View style={styles.countdownContent}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shortTitle: { ...typography.heading, color: colors.ink },
  shortBody: { ...typography.body, color: colors.inkSoft },
  trackingNotice: { ...typography.caption, color: colors.inkSoft, textAlign: 'center' },
  page: { flex: 1, backgroundColor: colors.ivory },
  selectionScreen: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 10, backgroundColor: colors.ivory },
  selectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  selectionSummary: { ...typography.label, color: colors.inkSoft, flex: 1, minWidth: 0 },
  selectAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  selectAllText: { ...typography.label, color: colors.orange },
  selectionList: { flex: 1 },
  selectionContent: { gap: spacing.sm, paddingBottom: spacing.md },
  selectionDog: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 76, backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  selectionDogSelected: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  selectionCopy: { flex: 1, gap: 2 },
  selectionName: { ...typography.heading, color: colors.ink },
  selectionMeta: { ...typography.caption, color: colors.inkSoft },
  stats: { alignItems: 'center', backgroundColor: colors.orangeSoft, borderColor: colors.orangeLine, borderWidth: 1, borderRadius: radius.lg, flexDirection: 'row', paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  stat: { alignItems: 'center', flex: 1, gap: 2 },
  statValue: { ...typography.display, color: colors.ink, fontVariant: ['tabular-nums'] },
  secondaryValue: { fontSize: typography.title.fontSize, color: colors.inkSoft },
  statLabel: { ...typography.label, color: colors.inkSoft },
  divider: { backgroundColor: colors.orangeLine, height: 32, width: 1 },
  mapCard: { flex: 1, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  map: { flex: 1 },
  mapControls: { alignItems: 'flex-end', bottom: spacing.xl, gap: spacing.sm, position: 'absolute', right: spacing.md },
  mapButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  facilityButtonActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  facilityNotice: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, bottom: spacing.xl, flexDirection: 'row', gap: spacing.xs, left: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, position: 'absolute', right: 72 },
  facilityNoticeText: { color: colors.inkSoft, ...typography.caption },
  guideBanner: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, left: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, position: 'absolute', right: spacing.md, top: spacing.md },
  guideText: { flex: 1 },
  guideTitle: { ...typography.body, color: colors.ink, fontWeight: '600' },
  guideMeta: { ...typography.caption, color: colors.inkSoft, fontVariant: ['tabular-nums'] },
  photoButton: { height: 48, width: 48 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(245, 247, 245, 0.7)', justifyContent: 'center', padding: spacing.lg },
  overlayBody: { alignItems: 'stretch', gap: spacing.md },
  overlayText: { ...typography.body, color: colors.ink, textAlign: 'center' },
  countdownScreen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, backgroundColor: colors.ink, justifyContent: 'center', paddingHorizontal: spacing.xl },
  countdownContent: { width: '100%', maxWidth: 340, alignSelf: 'center', alignItems: 'center', gap: spacing.lg },
  countdownBadge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  countdownBadgeLabel: { ...typography.label, color: colors.orangeSoft, fontSize: 13 },
  countdownNumber: { color: colors.ivory, fontSize: 116, lineHeight: 136, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -4, textAlign: 'center' },
  countdownProgress: { flexDirection: 'row', gap: spacing.sm },
  progressSegment: { width: 42, height: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.16)' },
  progressSegmentActive: { backgroundColor: '#CFA68B' },
  countdownTitle: { ...typography.heading, color: colors.ivory, textAlign: 'center', marginTop: spacing.xs },
  startingTitle: { ...typography.display, color: colors.ivory, textAlign: 'center' },
  countdownCancel: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: spacing.xs, width: '100%', maxWidth: 240, minHeight: 50, borderRadius: radius.pill, borderColor: 'rgba(255,255,255,0.24)', borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: spacing.xl },
  countdownCancelPressed: { opacity: 0.7 },
  countdownCancelLabel: { ...typography.body, color: colors.ivory, fontWeight: '600' },
  discard: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm },
  discardLabel: { ...typography.label, color: colors.inkSoft },
});
