import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { NaverWebMap } from '../../components/map/NaverWebMap';
import type { MapMoveTo } from '../../components/map/naverMapCommon';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import { formatDistance } from '../../utils/geo';

export function CourseMapScreen({ navigation, route }: RootScreenProps<'CourseMap'>) {
  const { guide, type, destination, address, estimated } = route.params;
  const focused = useIsFocused();
  const { status, request } = useLocationPermission({ askOnce: true });
  const [refreshKey, setRefreshKey] = useState(0);
  const current = useCurrentLocation(focused && status === 'granted', refreshKey);
  const [moveTo, setMoveTo] = useState<MapMoveTo | null>(null);
  const [fitKey, setFitKey] = useState(0);
  const [follow, setFollow] = useState(false);
  const path = useMemo(() => guide.path.slice(), [guide.path, fitKey]);
  const markers = useMemo(() => [{ id: 1, ...destination, category: type }], [destination, type]);

  return (
    <Screen title="코스 위치" onBack={navigation.goBack} scroll={false} compact edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.mapWrap}>
        <NaverWebMap style={styles.map} initialCamera={{ ...destination, zoom: 16 }} myLocation={current} follow={follow} onUserGesture={() => { setFollow(false); setMoveTo(null); }} route={path} fitRoute facilities={markers} moveTo={moveTo} />
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="코스 전체 보기" style={styles.control} onPress={() => { setFollow(false); setMoveTo(null); setFitKey(key => key + 1); }}><Ionicons name="map-outline" size={21} color={colors.inkSoft} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="내 위치로 이동" style={styles.control} onPress={() => { setFollow(true); if (status !== 'granted') { void request(); return; } setRefreshKey(key => key + 1); if (current) setMoveTo({ latitude: current.latitude, longitude: current.longitude, zoom: 16 }); }}><Ionicons name="locate-outline" size={22} color={follow ? colors.orange : colors.inkSoft} /></Pressable>
        </View>
      </View>
      <AppCard style={styles.summary}>
        <Text style={styles.title}>{guide.title}</Text>
        {address ? <Text style={styles.meta}>{address}</Text> : null}
        <Text style={styles.distance}>왕복 {formatDistance(guide.distanceMeters)} · 약 {guide.estimatedMinutes}분</Text>
        {estimated ? <Text style={styles.meta}>직선거리 기준이에요. 실제 보행 경로와 다를 수 있어요.</Text> : null}
        <AppButton label="이 코스로 산책 시작하기" icon="footsteps-outline" onPress={() => navigation.replace('Walk', { guide })} />
      </AppCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapWrap: { flex: 1, minHeight: 160, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.ivorySoft, borderColor: colors.line, borderWidth: 1 },
  map: { flex: 1 },
  controls: { position: 'absolute', right: spacing.md, bottom: spacing.md, gap: spacing.sm },
  control: { backgroundColor: colors.white, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.heading, color: colors.ink }, meta: { ...typography.caption, color: colors.inkSoft }, distance: { ...typography.body, fontWeight: '700', color: colors.orange },
  summary: { gap: spacing.sm },
});
