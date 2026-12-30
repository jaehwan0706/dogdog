import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '../theme';
import type { WalkPoint } from '../types/walk';
import { notify } from '../utils/dialog';
import { fitRoute, formatClock, formatDistance, shareableRoute } from '../utils/geo';
import { shareView } from '../utils/shareView';
import { AppButton } from './AppButton';
import { HomeDog } from './dog/HomeDog';

type Props = {
  title: string;
  dateText: string;
  distanceMeters: number;
  durationSeconds: number;
  points: WalkPoint[];
  photoUrl: string | null;
  onClose: () => void;
};

const CARD_WIDTH = 300;
const CARD_HEIGHT = 375;
const ROUTE_HEIGHT = 190;
const LINE_WIDTH = 5;

// 산책 결과를 이미지로 만들어 공유한다. 지도를 넣지 않고 출발·도착 주변 200m 는 빼서 집 위치가 드러나지 않게 한다
export function WalkShareSheet({ title, dateText, distanceMeters, durationSeconds, points, photoUrl, onClose }: Props) {
  const card = useRef<ComponentRef<typeof View>>(null);
  const [showRoute, setShowRoute] = useState(true);
  const [showPhoto, setShowPhoto] = useState(true);
  const [photoState, setPhotoState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [sharing, setSharing] = useState(false);
  const segments = useMemo(
    () => fitRoute(shareableRoute(points), CARD_WIDTH - spacing.lg * 2, ROUTE_HEIGHT, LINE_WIDTH),
    [points],
  );
  const hasRoute = segments.length > 0;
  const withPhoto = showPhoto && photoUrl !== null && photoState !== 'failed';

  const share = async () => {
    setSharing(true);
    try {
      await shareView(card, '산책 기록 공유');
    } catch (e) {
      notify('공유하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.heading}>산책 기록 공유</Text>
            <View ref={card} collapsable={false} style={styles.card}>
              <View style={styles.cardHeader}>
                {withPhoto && (
                  <Image source={{ uri: photoUrl }} style={styles.photo} onLoad={() => setPhotoState('ready')} onError={() => setPhotoState('failed')} />
                )}
                <View style={styles.flex}>
                  <Text allowFontScaling={false} numberOfLines={2} style={styles.cardTitle}>{title}</Text>
                  <Text allowFontScaling={false} style={styles.cardMeta}>{dateText}</Text>
                </View>
              </View>
              <View style={styles.route}>
                {showRoute && segments.map((segment, index) => (
                  <View
                    key={index}
                    style={[styles.line, { left: segment.x - segment.length / 2, top: segment.y - LINE_WIDTH / 2, width: segment.length, transform: [{ rotate: `${segment.angle}rad` }] }]}
                  />
                ))}
              </View>
              <View style={styles.cardStats}>
                <CardStat label="거리" value={formatDistance(distanceMeters)} />
                <CardStat label="시간" value={formatClock(durationSeconds)} />
                <View style={styles.brandBox}>
                  <HomeDog mood="happy" active={false} size={64} />
                  <Text allowFontScaling={false} style={styles.brand}>댕산책</Text>
                </View>
              </View>
            </View>
            <View style={styles.options}>
              <Option label="경로 모양" value={showRoute && hasRoute} disabled={!hasRoute} onChange={setShowRoute} />
              {photoUrl !== null && photoState !== 'failed' && <Option label="반려견 사진" value={showPhoto} onChange={setShowPhoto} />}
              <Text style={styles.notice}>
                {hasRoute
                  ? '지도는 넣지 않고, 출발·도착 지점에서 200m 안의 경로는 숨겼어요.'
                  : points.length > 1
                    ? '출발·도착 지점에서 200m 안의 경로를 숨기면 남는 길이 없어 경로는 넣지 않아요.'
                    : '기록된 경로가 없어 거리와 시간만 넣어요.'}
              </Text>
            </View>
            <AppButton label={sharing ? '이미지를 만드는 중…' : '공유하기'} disabled={sharing || (withPhoto && photoState === 'loading')} onPress={share} />
            <AppButton label="닫기" variant="secondary" onPress={onClose} />
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function CardStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text allowFontScaling={false} style={styles.cardMeta}>{label}</Text>
      <Text allowFontScaling={false} style={styles.cardValue}>{value}</Text>
    </View>
  );
}

function Option({ label, value, disabled = false, onChange }: { label: string; value: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.option}>
      <Text style={styles.optionLabel}>{label}</Text>
      <Switch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={onChange} trackColor={{ true: colors.orange, false: colors.line }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.ivory, flex: 1 },
  content: { alignSelf: 'center', gap: spacing.lg, maxWidth: 480, padding: spacing.lg, width: '100%' },
  heading: { ...typography.title, color: colors.ink },
  flex: { flex: 1 },
  card: { alignSelf: 'center', backgroundColor: colors.orangeSoft, height: CARD_HEIGHT, justifyContent: 'space-between', padding: spacing.lg, width: CARD_WIDTH },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  photo: { borderRadius: 28, height: 56, width: 56 },
  cardTitle: { ...typography.heading, color: colors.ink },
  cardMeta: { ...typography.caption, color: colors.inkSoft },
  cardValue: { ...typography.title, color: colors.ink, fontVariant: ['tabular-nums'] },
  cardStats: { alignItems: 'flex-end', flexDirection: 'row', gap: spacing.xl },
  brandBox: { alignItems: 'center', marginLeft: 'auto' },
  brand: { ...typography.label, color: colors.inkSoft },
  route: { height: ROUTE_HEIGHT },
  line: { backgroundColor: colors.orange, borderRadius: LINE_WIDTH / 2, height: LINE_WIDTH, position: 'absolute' },
  options: { gap: spacing.md },
  option: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  optionLabel: { ...typography.label, color: colors.ink },
  notice: { ...typography.caption, color: colors.inkSoft },
});
