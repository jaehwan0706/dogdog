import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { facilityService } from '../../api/facility/facilityService';
import { FacilityDetailSheet } from '../../components/map/FacilitySheets';
import { FACILITY_MARKER_STYLE } from '../../components/map/naverMapHtml';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/shop/ShopParts';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';

// 즐겨찾기한 공원과 반려견 동반 시설. 누르면 상세(여기서 즐겨찾기 해제도 가능)
export function FavoriteFacilitiesScreen({ navigation }: RootScreenProps<'FavoriteFacilities'>) {
  const favorites = useAsyncData(() => facilityService.getFavorites(), []);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const list = favorites.data ?? [];

  // 상세에서 즐겨찾기를 해제했을 수 있어 닫을 때 다시 불러온다
  const closeDetail = () => {
    setSelectedId(null);
    favorites.reload();
  };

  return (
    <Screen title="즐겨찾는 장소" subtitle={list.length > 0 ? `${list.length}곳` : undefined} onBack={navigation.goBack}>
      {list.length > 0 && !favorites.error ? (
        <View style={styles.list}>
          {list.map((facility) => (
            <Pressable
              key={facility.id}
              accessibilityRole="button"
              onPress={() => setSelectedId(facility.id)}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <View style={[styles.badge, { borderColor: FACILITY_MARKER_STYLE[facility.category]?.color ?? colors.line }]}>
                <Text style={styles.emoji}>{FACILITY_MARKER_STYLE[facility.category]?.emoji ?? '🐾'}</Text>
              </View>
              <View style={styles.copy}>
                <Text style={styles.name} numberOfLines={1}>{facility.name}</Text>
                <Text style={styles.caption} numberOfLines={1}>{facility.categoryLabel}{facility.address ? ` · ${facility.address}` : ''}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />
            </Pressable>
          ))}
        </View>
      ) : favorites.loading || favorites.error ? (
        <LoadState loading={favorites.loading} error={favorites.error} onRetry={favorites.reload} />
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="star-outline" size={24} color={colors.inkSoft} />
          </View>
          <Text style={styles.emptyTitle}>즐겨찾는 장소가 없어요</Text>
          <Text style={styles.emptyText}>지도에서 공원이나 시설을 누르고 별 버튼을 눌러 보세요.</Text>
        </View>
      )}
      <FacilityDetailSheet facilityId={selectedId} onClose={closeDetail} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  item: { alignItems: 'center', borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: spacing.md, minHeight: 64, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  pressed: { opacity: 0.75 },
  badge: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.pill, borderWidth: 2, height: 40, justifyContent: 'center', width: 40 },
  emoji: { fontSize: 18 },
  copy: { flex: 1, gap: 2 },
  name: { ...typography.label, color: colors.ink },
  caption: { ...typography.caption, color: colors.inkSoft },
  empty: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.section },
  emptyIcon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 50, justifyContent: 'center', width: 50 },
  emptyTitle: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  emptyText: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
});
