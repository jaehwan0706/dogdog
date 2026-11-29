import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { dogService } from '../../api/dog/dogService';
import { AppButton } from '../../components/AppButton';
import { BreedAutocomplete } from '../../components/dog/BreedAutocomplete';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { dogStore } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Dog, DogGender, DogInput } from '../../types/dog';
import type { PickedPhoto } from '../../types/photoPin';
import { formatDateInput, isValidDate } from '../../utils/format';
import { pickPhoto } from '../../utils/pickPhoto';

const profilePhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

// 반려견 등록(온보딩·추가)과 수정에서 같이 쓰는 입력 폼. 저장에 성공하면 dogStore 에 반영하고 onSaved 호출
export function DogForm({ dog, submitLabel, onSaved }: { dog?: Dog; submitLabel: string; onSaved: (dog: Dog) => void }) {
  const [name, setName] = useState(dog?.name ?? '');
  const [breed, setBreed] = useState(dog?.breed ?? '');
  const [gender, setGender] = useState<DogGender | undefined>(dog?.gender ?? undefined);
  const [birthDate, setBirthDate] = useState(dog?.birthDate ?? '');
  const [weight, setWeight] = useState(dog?.weightKg ? String(dog.weightKg) : '');
  const [neutered, setNeutered] = useState<boolean | undefined>(dog?.neutered ?? undefined);
  const [photo, setPhoto] = useState<PickedPhoto>();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [selectingPhoto, setSelectingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = saving || selectingPhoto;
  const photoLabel = photo || dog?.profileImageUrl ? '사진 변경' : '사진 추가';

  const choosePhoto = async () => {
    if (busy) return;
    setSelectingPhoto(true);
    setPhotoError(null);
    try {
      const picked = await pickPhoto('library');
      if (!picked) return;
      if (!profilePhotoTypes.has(picked.mimeType.toLowerCase())) {
        setPhotoError('JPG, PNG, WebP, HEIC 사진을 선택해 주세요.');
        return;
      }
      setPhoto(picked);
    } catch {
      setPhotoError('사진을 가져오지 못했어요. 다시 선택해 주세요.');
    } finally {
      setSelectingPhoto(false);
    }
  };

  const save = async () => {
    if (busy) return;
    if (birthDate && !isValidDate(birthDate)) {
      setError('생일을 다시 확인해 주세요. 숫자 8자리로 입력하면 돼요. (예: 20230501)');
      return;
    }
    const weightKg = weight ? Number(weight) : undefined;
    if (weightKg !== undefined && !(weightKg > 0)) {
      setError('몸무게는 숫자로 입력해 주세요.');
      return;
    }
    const input: DogInput = { name: name.trim(), breed: breed.trim() || undefined, gender, birthDate: birthDate || undefined, weightKg, neutered };
    setSaving(true);
    setError(null);
    try {
      const saved = dog ? await dogService.updateDog(dog.id, input, photo) : await dogService.createDog(input, photo);
      dogStore.upsert(saved);
      onSaved(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.photoRow}>
        <DogAvatar dog={dog} previewUri={photo?.uri} size={78} iconSize={28} />
        <View style={styles.photoActions}>
          <Pressable accessibilityLabel={photoLabel} accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={choosePhoto} style={({ pressed }) => [styles.photoButton, pressed && styles.photoPressed]}>
            <Ionicons name="image-outline" size={17} color={colors.orange} />
            <Text style={styles.photoButtonLabel}>{photoLabel}</Text>
          </Pressable>
          {photo ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => setPhoto(undefined)} style={styles.photoCancel}>
              <Text style={styles.label}>선택 취소</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {photoError ? <Text accessibilityRole="alert" style={styles.error}>{photoError}</Text> : null}
      <Field label="이름 *"><TextInput onChangeText={setName} placeholder="예: 보리" placeholderTextColor={colors.inkFaint} style={styles.input} value={name} /></Field>
      <Field label="견종"><BreedAutocomplete onChange={setBreed} value={breed} /></Field>
      <Field label="성별">
        <View style={styles.choices}>
          <Choice label="남아" active={gender === 'MALE'} onPress={() => setGender('MALE')} />
          <Choice label="여아" active={gender === 'FEMALE'} onPress={() => setGender('FEMALE')} />
        </View>
      </Field>
      <Field label="생일"><TextInput keyboardType="number-pad" maxLength={10} onChangeText={(text) => setBirthDate(formatDateInput(text))} placeholder="YYYY-MM-DD" placeholderTextColor={colors.inkFaint} style={styles.input} value={birthDate} /></Field>
      <Field label="몸무게 (kg)"><TextInput keyboardType="decimal-pad" onChangeText={setWeight} placeholder="예: 8.5" placeholderTextColor={colors.inkFaint} style={styles.input} value={weight} /></Field>
      <Field label="중성화">
        <View style={styles.choices}>
          <Choice label="했어요" active={neutered === true} onPress={() => setNeutered(true)} />
          <Choice label="안 했어요" active={neutered === false} onPress={() => setNeutered(false)} />
        </View>
      </Field>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <AppButton disabled={!name.trim() || busy} label={saving ? '저장 중…' : submitLabel} onPress={save} />
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.choice, active && styles.choiceActive]}>
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  photoRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.lg },
  photoActions: { alignItems: 'flex-start', flex: 1 },
  photoButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.md },
  photoButtonLabel: { ...typography.label, color: colors.orange },
  photoPressed: { backgroundColor: colors.orangeSoft },
  photoCancel: { justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm },
  field: { gap: spacing.xs },
  label: { ...typography.label, color: colors.inkSoft },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 50, paddingHorizontal: spacing.lg },
  choices: { flexDirection: 'row', gap: spacing.sm },
  choice: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flex: 1, minHeight: 46, justifyContent: 'center' },
  choiceActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  choiceText: { ...typography.body, color: colors.inkSoft, fontWeight: '600' },
  choiceTextActive: { color: colors.orange },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
});
