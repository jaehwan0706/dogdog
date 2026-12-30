import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { photoPinService } from '../../api/map/photoPinService';
import { PhotoPinDetailSheet } from '../../components/map/PhotoPinSheets';
import { PhotoImage } from '../../components/PhotoImage';
import { Screen } from '../../components/Screen';
import { LoadState } from '../../components/shop/ShopParts';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { RootScreenProps } from '../../navigation/RootNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import type { PhotoPin } from '../../types/photoPin';
import { confirmAction, notify } from '../../utils/dialog';
import { toDateKey } from '../../utils/walkStats';

const COLUMNS = 3;
const GAP = 4;
const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

// 내가 남긴 사진 핀을 날짜별 사진 모음으로 보여준다. 사진을 누르면 크게 보기·지도에서 보기·삭제
export function PhotoPinListScreen({ navigation }: RootScreenProps<'PhotoPins'>) {
  const pins = useAsyncData(() => photoPinService.getMyPins(), []);
  // 사진 주소(서명)는 1시간 뒤 만료되므로 화면에 돌아올 때마다 다시 불러온다
  const { reload } = pins;
  const focusedOnce = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focusedOnce.current) reload();
    focusedOnce.current = true;
  }, [reload]));

  const [selectedPin, setSelectedPin] = useState<PhotoPin | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { width } = useWindowDimensions();
  // 화면 좌우 여백(Screen 의 spacing.xl)을 뺀 폭을 3칸으로
  const tileSize = Math.floor((width - spacing.xl * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  const list = pins.data ?? [];
  const groups = groupByDate(list);

  const showOnMap = (pin: PhotoPin) => {
    setSelectedPin(null);
    navigation.popTo('Tabs', { screen: '지도', params: { pinId: pin.id } });
  };

  const showWalk = (pin: PhotoPin) => {
    if (pin.walkId === null) return;
    setSelectedPin(null);
    navigation.navigate('WalkResult', { walkId: pin.walkId });
  };

  const deletePin = (pin: PhotoPin) =>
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
    <Screen title="사진 핀" subtitle={list.length > 0 ? `${list.length}장` : undefined} onBack={navigation.goBack}>
      {list.length > 0 && !pins.error ? (
        groups.map(([dateKey, items]) => (
          <View key={dateKey} style={styles.group}>
            <Text accessibilityRole="header" style={styles.date}>{formatDateHeader(dateKey)}</Text>
            <View style={styles.grid}>
              {items.map((pin) => (
                <Pressable
                  key={pin.id}
                  accessibilityRole="button"
                  accessibilityLabel={pin.memo ? `사진 핀: ${pin.memo}` : '사진 핀'}
                  onPress={() => setSelectedPin(pin)}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <PhotoImage compact uri={pin.imageUrl} style={[styles.tile, { width: tileSize, height: tileSize }]} />
                </Pressable>
              ))}
            </View>
          </View>
        ))
      ) : (
        <LoadState
          loading={pins.loading}
          error={pins.error}
          empty
          emptyText="아직 남긴 사진 핀이 없어요. 산책 중에 카메라 버튼으로 지금 있는 곳에 사진을 남겨 보세요."
          onRetry={pins.reload}
        />
      )}
      <PhotoPinDetailSheet
        pin={selectedPin}
        deleting={deleting}
        onClose={() => setSelectedPin(null)}
        onDelete={deletePin}
        onShowOnMap={showOnMap}
        onShowWalk={showWalk}
      />
    </Screen>
  );
}

// 최신순(서버 응답 순서와 관계없이)으로 날짜별 묶음
function groupByDate(pins: PhotoPin[]) {
  const sorted = [...pins].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const groups = new Map<string, PhotoPin[]>();
  for (const pin of sorted) {
    const key = toDateKey(new Date(pin.createdAt));
    groups.set(key, [...(groups.get(key) ?? []), pin]);
  }
  return [...groups.entries()];
}

// "2026-12-07" → "12월 7일 (월)", 올해가 아니면 연도도 붙임
function formatDateHeader(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const prefix = year === new Date().getFullYear() ? '' : `${year}년 `;
  return `${prefix}${month}월 ${day}일 (${DAY_LABELS[date.getDay()]})`;
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  date: { color: colors.ink, ...typography.label },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { backgroundColor: colors.ivorySoft, borderRadius: radius.sm },
  pressed: { opacity: 0.7 },
});
