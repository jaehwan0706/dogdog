import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { dogService } from '../../api/dog/dogService';
import { AppButton } from '../../components/AppButton';
import { DatePickerField } from '../../components/DatePickerField';
import { BreedAutocomplete } from '../../components/dog/BreedAutocomplete';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { ProfilePhotoEditor } from '../../components/dog/ProfilePhotoEditor';
import { dogStore } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Dog, DogGender, DogInput } from '../../types/dog';
import type { PickedPhoto } from '../../types/photoPin';
import { dogWeightError } from '../../utils/dogRules';
import { pickProfilePhoto } from '../../utils/pickPhoto';
import { toDateKey } from '../../utils/walkStats';
import type { PhotoCrop, ProfilePhotoSource } from '../../utils/profilePhotoCrop';

const profilePhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

type DogFormProps = {
  dog?: Dog;
  submitLabel: string;
  onSaved: (dog: Dog) => void;
  additionalSubmit?: { label: string; onSaved: (dog: Dog) => void };
  skip?: { label: string; onPress: () => void };
};

// 반려견 등록(온보딩·추가)과 수정에서 같이 쓰는 입력 폼. 저장에 성공하면 dogStore 에 반영하고 선택한 다음 동작을 호출한다.
export function DogForm({ dog, submitLabel, onSaved, additionalSubmit, skip }: DogFormProps) {
  const [name, setName] = useState(dog?.name ?? '');
  const [breed, setBreed] = useState(dog?.breed ?? '');
  const [gender, setGender] = useState<DogGender | undefined>(dog?.gender ?? undefined);
  const [birthDate, setBirthDate] = useState(dog?.birthDate ?? '');
  const [weight, setWeight] = useState(dog?.weightKg ? String(dog.weightKg) : '');
  const [neutered, setNeutered] = useState<boolean | undefined>(dog?.neutered ?? undefined);
  const [selection, setSelection] = useState<{ photo: PickedPhoto; source: ProfilePhotoSource; crop: PhotoCrop }>();
  const [editingPhoto, setEditingPhoto] = useState<{ source: ProfilePhotoSource; crop?: PhotoCrop }>();
  const photo = selection?.photo;
  const [useDefaultPhoto, setUseDefaultPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [selectingPhoto, setSelectingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const weightError = dogWeightError(weight);
  const busy = saving || selectingPhoto || Boolean(editingPhoto);
  const hasSavedPhoto = Boolean(dog?.profileImageUrl);
  const photoLabel = photo || (hasSavedPhoto && !useDefaultPhoto) ? '사진 변경' : '사진 추가';

  const choosePhoto = async () => {
    if (busy) return;
    Keyboard.dismiss();
    setSelectingPhoto(true);
    setPhotoError(null);
    try {
      const picked = await pickProfilePhoto();
      if (!picked) return;
      if (!profilePhotoTypes.has(picked.mimeType.toLowerCase())) {
        setPhotoError('JPG, PNG, WebP, HEIC 사진을 선택해 주세요.');
        return;
      }
      setEditingPhoto({ source: picked });
    } catch {
      setPhotoError('사진을 가져오지 못했어요. 다시 선택해 주세요.');
    } finally {
      setSelectingPhoto(false);
    }
  };

  const save = async (afterSave: (dog: Dog) => void) => {
    if (busy || savingRef.current || !name.trim()) return;
    if (weightError) return;
    const weightKg = weight.trim() ? Number(weight) : undefined;
    const input: DogInput = { name: name.trim(), breed: breed.trim() || undefined, gender, birthDate: birthDate || undefined, weightKg, neutered };
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const saved = dog ? await dogService.updateDog(dog.id, input, photo, useDefaultPhoto) : await dogService.createDog(input, photo);
      dogStore.upsert(saved);
      afterSave(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.photoRow}>
        <DogAvatar dog={useDefaultPhoto ? undefined : dog} previewUri={photo?.uri} size={78} iconSize={28} />
        <View style={styles.photoActions}>
          <Pressable accessibilityLabel={photoLabel} accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={choosePhoto} style={({ pressed }) => [styles.photoButton, pressed && styles.photoPressed]}>
            <Ionicons name="image-outline" size={17} color={colors.orange} />
            <Text style={styles.photoButtonLabel}>{photoLabel}</Text>
          </Pressable>
          <View style={styles.photoSecondaryActions}>
            {selection ? (
              <>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => { Keyboard.dismiss(); setEditingPhoto({ source: selection.source, crop: selection.crop }); }} style={styles.photoCancel}>
                  <Text style={styles.photoButtonLabel}>사진 조정</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => setSelection(undefined)} style={styles.photoCancel}>
                  <Text style={styles.label}>선택 취소</Text>
                </Pressable>
              </>
            ) : null}
            {hasSavedPhoto && (photo || !useDefaultPhoto) ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setSelection(undefined); setUseDefaultPhoto(true); setPhotoError(null); }} style={styles.photoCancel}>
                <Text style={styles.label}>기본 사진으로 변경</Text>
              </Pressable>
            ) : null}
            {useDefaultPhoto && !photo ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => setUseDefaultPhoto(false)} style={styles.photoCancel}>
                <Text style={styles.label}>기존 사진으로 되돌리기</Text>
              </Pressable>
            ) : null}
          </View>
          {useDefaultPhoto && !photo ? <Text style={styles.photoHint}>저장하면 기본 사진으로 변경돼요.</Text> : null}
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
      <Field label="생일">
        <DatePickerField label="생일" value={birthDate} onChange={setBirthDate} placeholder="달력에서 골라 주세요" min={`${new Date().getFullYear() - 40}-01-01`} max={toDateKey(new Date())} startWithYear clearable={!dog?.birthDate} />
      </Field>
      <Field label="몸무게 (kg)"><TextInput keyboardType="decimal-pad" onChangeText={setWeight} placeholder="예: 8.5" placeholderTextColor={colors.inkFaint} style={[styles.input, weightError && styles.inputError]} value={weight} />
        {weightError ? <Text accessibilityRole="alert" style={styles.fieldError}>{weightError}</Text> : null}
      </Field>
      <Field label="중성화">
        <View style={styles.choices}>
          <Choice label="했어요" active={neutered === true} onPress={() => setNeutered(true)} />
          <Choice label="안 했어요" active={neutered === false} onPress={() => setNeutered(false)} />
        </View>
      </Field>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.submitActions}>
        <AppButton disabled={!name.trim() || weightError !== null || busy} label={saving ? '저장 중…' : submitLabel} onPress={() => save(onSaved)} />
        {additionalSubmit ? (
          <AppButton disabled={!name.trim() || weightError !== null || busy} icon="add-outline" variant="outline" label={additionalSubmit.label} onPress={() => save(additionalSubmit.onSaved)} />
        ) : null}
        {skip ? <AppButton disabled={busy} label={skip.label} variant="ghost" onPress={skip.onPress} /> : null}
      </View>
      {editingPhoto ? (
        <ProfilePhotoEditor
          source={editingPhoto.source}
          initialCrop={editingPhoto.crop}
          onCancel={() => setEditingPhoto(undefined)}
          onApply={(edited, crop) => { setSelection({ photo: edited, source: editingPhoto.source, crop }); setEditingPhoto(undefined); }}
        />
      ) : null}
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
  submitActions: { gap: spacing.sm },
  photoRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.lg },
  photoActions: { alignItems: 'flex-start', flex: 1 },
  photoButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.md },
  photoButtonLabel: { ...typography.label, color: colors.orange },
  photoPressed: { backgroundColor: colors.orangeSoft },
  photoSecondaryActions: { flexDirection: 'row', flexWrap: 'wrap' },
  photoCancel: { justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm },
  photoHint: { ...typography.caption, color: colors.inkSoft, paddingHorizontal: spacing.sm },
  field: { gap: spacing.xs },
  label: { ...typography.label, color: colors.inkSoft },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 50, paddingHorizontal: spacing.lg },
  inputError: { borderColor: colors.danger },
  fieldError: { ...typography.caption, color: colors.danger },
  choices: { flexDirection: 'row', gap: spacing.sm },
  choice: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, flex: 1, minHeight: 46, justifyContent: 'center' },
  choiceActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  choiceText: { ...typography.body, color: colors.inkSoft, fontWeight: '600' },
  choiceTextActive: { color: colors.orange },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
});
