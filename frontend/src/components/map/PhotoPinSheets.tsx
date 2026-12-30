import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton } from '../AppButton';
import { PhotoImage } from '../PhotoImage';
import { colors, radius, spacing, typography } from '../../theme';
import type { PhotoPin, PickedPhoto } from '../../types/photoPin';
import { formatMeetAt } from '../../utils/format';

const MEMO_MAX = 200;

// 화면 아래에서 올라오는 시트. 바깥(어두운 부분)을 누르면 닫힘
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />
        <View style={styles.sheet}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// 사진을 고른 뒤 저장 전 미리보기 + 메모 입력
export function PhotoPinCreateSheet({ photo, saving, onCancel, onSave }: {
  photo: PickedPhoto | null;
  saving: boolean;
  onCancel: () => void;
  onSave: (memo: string) => void;
}) {
  const [memo, setMemo] = useState('');

  // 새 사진을 고를 때마다 메모 초기화
  useEffect(() => {
    if (photo) setMemo('');
  }, [photo]);

  return (
    <Sheet visible={photo !== null} onClose={saving ? () => {} : onCancel}>
      <Text style={styles.title}>사진 핀 남기기</Text>
      <Text style={styles.caption}>지금 있는 위치에 사진 핀이 생겨요. 나만 볼 수 있어요.</Text>
      {photo && <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />}
      <TextInput
        value={memo}
        onChangeText={setMemo}
        maxLength={MEMO_MAX}
        placeholder="한 줄 메모 (선택)"
        placeholderTextColor={colors.inkFaint}
        style={styles.input}
        editable={!saving}
      />
      <View style={styles.buttons}>
        <View style={styles.button}>
          <AppButton label="취소" variant="ghost" onPress={onCancel} disabled={saving} />
        </View>
        <View style={styles.button}>
          <AppButton label={saving ? '저장 중…' : '저장'} onPress={() => onSave(memo.trim())} disabled={saving} />
        </View>
      </View>
    </Sheet>
  );
}

// 핀(지도 마커·사진 핀 목록)을 눌렀을 때 상세 + 삭제.
// 목록에서 열면 지도에서 보기·산책 기록 보기 버튼도 보인다
export function PhotoPinDetailSheet({ pin, deleting, onClose, onDelete, onShowOnMap, onShowWalk }: {
  pin: PhotoPin | null;
  deleting: boolean;
  onClose: () => void;
  onDelete: (pin: PhotoPin) => void;
  onShowOnMap?: (pin: PhotoPin) => void;
  onShowWalk?: (pin: PhotoPin) => void;
}) {
  return (
    <Sheet visible={pin !== null} onClose={onClose}>
      {pin && (
        <>
          <PhotoImage uri={pin.imageUrl} style={styles.photo} failedText={photoFailedText(pin)} />
          {pin.memo && <Text style={styles.memo}>{pin.memo}</Text>}
          <Text style={styles.caption}>{formatMeetAt(pin.createdAt)}</Text>
          {onShowOnMap || (onShowWalk && pin.walkId !== null) ? (
            <View style={styles.buttons}>
              {onShowOnMap ? (
                <View style={styles.button}>
                  <AppButton label="지도에서 보기" variant="secondary" onPress={() => onShowOnMap(pin)} disabled={deleting} />
                </View>
              ) : null}
              {onShowWalk && pin.walkId !== null ? (
                <View style={styles.button}>
                  <AppButton label="산책 기록 보기" variant="secondary" onPress={() => onShowWalk(pin)} disabled={deleting} />
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={styles.buttons}>
            <View style={styles.button}>
              <AppButton label={deleting ? '삭제 중…' : '삭제'} variant="ghost" onPress={() => onDelete(pin)} disabled={deleting} />
            </View>
            <View style={styles.button}>
              <AppButton label="닫기" onPress={onClose} />
            </View>
          </View>
        </>
      )}
    </Sheet>
  );
}

// 이 날 배포 전의 사진은 서버 디스크에 있어 배포할 때 지워졌다. 지금 저장소(Supabase)로 옮긴 뒤 올린 사진은 남아 있다 (#46)
const PHOTO_STORAGE_SINCE = '2026-12-03';

function photoFailedText(pin: PhotoPin) {
  return pin.createdAt.slice(0, 10) <= PHOTO_STORAGE_SINCE
    ? '초기에 올린 사진이라 서버를 바꾸는 과정에서 사라졌을 수 있어요. 불편을 드려 죄송해요.'
    : '사진을 불러오지 못했어요. 잠시 후 다시 열어 주세요.';
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.35)', flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.xl },
  title: { color: colors.ink, ...typography.heading },
  caption: { color: colors.inkSoft, ...typography.caption },
  photo: { aspectRatio: 4 / 3, backgroundColor: colors.ivorySoft, borderRadius: radius.md, width: '100%' },
  memo: { color: colors.ink, ...typography.body },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 50, paddingHorizontal: spacing.lg, ...typography.body },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1 },
});
