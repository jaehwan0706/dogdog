import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '../../theme';
import type { PickedPhoto } from '../../types/photoPin';
import { cropProfilePhoto } from '../../utils/cropProfilePhoto';
import { centeredPhotoCrop, constrainPhotoCrop, getPhotoCropRect, maxCropZoom, type PhotoCrop, type ProfilePhotoSource } from '../../utils/profilePhotoCrop';
import { AppButton } from '../AppButton';

type GestureFrame = { x: number; y: number; count: number; distance: number };

function gestureFrame(event: GestureResponderEvent): GestureFrame {
  const { touches, pageX, pageY } = event.nativeEvent;
  const a = touches?.[0];
  const b = touches?.[1];
  if (a && b) {
    return { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, count: 2, distance: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) };
  }
  return { x: a?.pageX ?? pageX, y: a?.pageY ?? pageY, count: 1, distance: 0 };
}

type Props = {
  source: ProfilePhotoSource;
  initialCrop?: PhotoCrop;
  onCancel: () => void;
  onApply: (photo: PickedPhoto, crop: PhotoCrop) => void;
};

export function ProfilePhotoEditor({ source, initialCrop, onCancel, onApply }: Props) {
  const { width, height } = useWindowDimensions();
  const diameter = Math.max(120, Math.min(340, width - 48, height - 404));
  const [crop, setCrop] = useState(() => constrainPhotoCrop(source, initialCrop ?? centeredPhotoCrop(source)));
  const cropRef = useRef(crop);
  const previousGesture = useRef<GestureFrame | null>(null);
  const applying = useRef(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = useCallback((next: PhotoCrop) => {
    if (applying.current) return;
    const bounded = constrainPhotoCrop(source, next);
    cropRef.current = bounded;
    setCrop(bounded);
  }, [source]);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !applying.current,
    onMoveShouldSetPanResponder: () => !applying.current,
    onPanResponderGrant: event => { previousGesture.current = gestureFrame(event); },
    onPanResponderMove: event => {
      const frame = gestureFrame(event);
      const previous = previousGesture.current;
      previousGesture.current = frame;
      // 손가락을 추가하거나 떼는 순간에는 기준점만 갱신해 사진이 튀지 않도록 한다.
      if (!previous || previous.count !== frame.count) return;
      const current = cropRef.current;
      const scale = getPhotoCropRect(source, current).width / diameter;
      const zoomFactor = frame.count === 2 && previous.distance > 0 ? frame.distance / previous.distance : 1;
      update({ x: current.x - (frame.x - previous.x) * scale, y: current.y - (frame.y - previous.y) * scale, zoom: current.zoom * zoomFactor });
    },
    onPanResponderRelease: () => { previousGesture.current = null; },
    onPanResponderTerminate: () => { previousGesture.current = null; },
    onPanResponderTerminationRequest: () => false,
  }), [diameter, source, update]);

  const rect = getPhotoCropRect(source, crop);
  const scale = diameter / rect.width;
  const changeZoom = (factor: number) => update({ ...cropRef.current, zoom: cropRef.current.zoom * factor });

  const apply = async () => {
    if (!loaded || applying.current) return;
    applying.current = true;
    setSaving(true);
    setError(null);
    const selectedCrop = cropRef.current;
    try {
      const result = await cropProfilePhoto(source, selectedCrop);
      onApply(result, selectedCrop);
    } catch (failure) {
      // 사진 주소나 파일 이름은 출력하지 않는다.
      if (__DEV__) console.warn('[ProfilePhotoEditor] crop failed:', failure instanceof Error ? failure.name : typeof failure, failure instanceof Error ? failure.message.replace(/(?:file|blob|data):\S+/g, '[image]') : 'Unknown failure');
      setError('사진을 편집하지 못했어요. 다시 시도하거나 다른 사진을 선택해 주세요.');
    } finally {
      applying.current = false;
      setSaving(false);
    }
  };

  const cancel = () => { if (!applying.current) onCancel(); };

  return (
    <Modal animationType="fade" onRequestClose={cancel} visible>
      <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']} accessibilityViewIsModal>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="사진 조정 취소" disabled={saving} onPress={cancel} style={styles.close}>
            <Ionicons name="close-outline" size={25} color={colors.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>프로필 사진 맞추기</Text>
          <View style={styles.closeSpacer} />
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.description}>원 안에 얼굴이 잘 보이도록 사진을 움직여 보세요.</Text>
          <View style={styles.previewCard}>
            <View accessibilityLabel="원형 사진 미리보기" testID="profile-photo-crop-preview" {...responder.panHandlers} style={[styles.preview, { width: diameter, height: diameter, borderRadius: diameter / 2 }]}>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Image source={{ uri: source.uri }} resizeMode="stretch" onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setError('이 사진을 표시할 수 없어요. 다른 사진을 선택해 주세요.'); }} style={{ position: 'absolute', width: source.width * scale, height: source.height * scale, left: -rect.originX * scale, top: -rect.originY * scale }} />
                <View style={[styles.cropBorder, { borderRadius: diameter / 2 }]} />
              </View>
            </View>
            <Text style={styles.previewLabel}>프로필에 표시될 모습</Text>
          </View>
          <View style={styles.controls}>
            <ZoomButton label="사진 축소" icon="remove" disabled={saving || crop.zoom <= 1} onPress={() => changeZoom(0.8)} />
            <View style={styles.zoomCopy}>
              <Text style={styles.zoomValue}>{Math.round(crop.zoom * 100)}%</Text>
              <Text style={styles.zoomHint}>두 손가락으로 확대·축소</Text>
            </View>
            <ZoomButton label="사진 확대" icon="add" disabled={saving || crop.zoom >= maxCropZoom(source)} onPress={() => changeZoom(1.25)} />
          </View>
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => update(centeredPhotoCrop(source))} style={styles.reset}>
            <Ionicons name="refresh-outline" size={16} color={colors.inkSoft} />
            <Text style={styles.resetLabel}>초기 위치로</Text>
          </Pressable>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        </ScrollView>
        <View style={styles.footer}>
          <AppButton label={saving ? '사진을 적용하는 중…' : '사진 적용'} onPress={apply} disabled={saving || !loaded} />
          <Text style={styles.footerText}>프로필을 저장하면 변경된 사진이 반영돼요.</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function ZoomButton({ label, icon, disabled, onPress }: { label: string; icon: 'add' | 'remove'; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.zoomButton, disabled && styles.disabled, pressed && styles.pressed]}><Ionicons name={icon} size={24} color={colors.ink} /></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ivory },
  header: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', padding: spacing.lg },
  title: { ...typography.heading, color: colors.ink, flexShrink: 1, textAlign: 'center' },
  close: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  closeSpacer: { width: 44 },
  content: { alignItems: 'center', flexGrow: 1, justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  description: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
  previewCard: { alignItems: 'center', gap: spacing.sm, borderRadius: radius.xl, backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, padding: spacing.sm },
  preview: { overflow: 'hidden', backgroundColor: colors.ivorySoft },
  cropBorder: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: colors.white },
  previewLabel: { ...typography.caption, color: colors.inkSoft },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  zoomButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.white },
  zoomCopy: { alignItems: 'center', minWidth: 112 },
  zoomValue: { ...typography.heading, color: colors.ink, fontVariant: ['tabular-nums'] },
  zoomHint: { ...typography.caption, color: colors.inkSoft },
  reset: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  resetLabel: { ...typography.label, color: colors.inkSoft },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  footer: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white, padding: spacing.lg, gap: spacing.sm },
  footerText: { ...typography.caption, color: colors.inkSoft, textAlign: 'center' },
  disabled: { opacity: 0.38 },
  pressed: { backgroundColor: colors.orangeSoft },
});
