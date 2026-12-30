import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { isMockAuth } from '../../api/auth/authService';
import { syncHealthReminder } from '../../hooks/useHealthReminderSync';
import { healthReminder } from '../../store/healthReminder';
import { nextReminderDates, reminderKindLabel, reminderKinds, reminderRepeats, type HealthReminder, type HealthReminderKind, type HealthReminderRepeat } from '../../store/healthReminderSchedule';
import { healthReminderStorage } from '../../store/healthReminderStorage';
import { colors, radius, spacing, typography } from '../../theme';
import type { Dog } from '../../types/dog';
import { confirmAction } from '../../utils/dialog';
import { addDays, toDateKey } from '../../utils/walkStats';
import { AppButton } from '../AppButton';
import { AppCard } from '../AppCard';
import { DatePickerField } from '../DatePickerField';

const MAX_PER_DOG = 5;

// 예방접종·심장사상충 약처럼 정해진 날 챙길 일을 아침 9시에 알려 준다
export function HealthReminderCard({ userId, dog }: { userId: number; dog: Dog }) {
  const [all, setAll] = useState(() => healthReminderStorage.load(userId));
  const [adding, setAdding] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const reminders = all.filter((item) => item.dogId === dog.id);
  // 서버 없이 실행하는 웹 미리보기에서만 화면을 체험할 수 있다
  const available = healthReminder.supported || (Platform.OS === 'web' && isMockAuth);

  const save = (next: HealthReminder[]) => {
    healthReminderStorage.save(userId, next);
    setAll(next);
    syncHealthReminder();
  };

  const add = async (input: Pick<HealthReminder, 'kind' | 'date' | 'repeat'>) => {
    if (healthReminder.supported && (await healthReminder.requestPermission()) !== 'granted') {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    save([...all, { ...input, dogId: dog.id, id: Math.max(0, ...all.map((item) => item.id)) + 1 }]);
    setAdding(false);
  };

  const remove = (reminder: HealthReminder) => confirmAction({
    title: `${reminderKindLabel(reminder.kind)} 알림을 지울까요?`,
    confirmText: '지우기',
    destructive: true,
    onConfirm: () => save(all.filter((item) => item.id !== reminder.id)),
  });

  return (
    <AppCard>
      <View style={styles.content}>
        <View>
          <Text accessibilityRole="header" style={styles.title}>예방접종·약 알림</Text>
          <Text style={styles.meta}>{available ? '정한 날 아침 9시에 알려 드려요.' : '알림은 휴대폰 앱에서 설정하고 받을 수 있어요.'}</Text>
        </View>
        {available ? reminders.map((reminder) => {
          const next = nextReminderDates(reminder, new Date(), 1)[0];
          return (
            <View key={reminder.id} style={styles.item}>
              <Ionicons name={reminder.kind === 'vaccine' ? 'medkit-outline' : 'notifications-outline'} size={20} color={colors.health} />
              <View style={styles.copy}>
                <Text style={styles.name}>{reminderKindLabel(reminder.kind)}</Text>
                <Text style={styles.meta}>{next ? `다음 ${next.getFullYear()}.${next.getMonth() + 1}.${next.getDate()} · ` : '지난 알림 · '}{reminderRepeats.find((item) => item.value === reminder.repeat)?.label}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${reminderKindLabel(reminder.kind)} 알림 지우기`} onPress={() => remove(reminder)} style={styles.remove}>
                <Ionicons name="trash-outline" size={19} color={colors.inkSoft} />
              </Pressable>
            </View>
          );
        }) : null}
        {blocked ? (
          <View style={styles.form}>
            <Text style={styles.meta}>알림이 꺼져 있어요. 기기 설정에서 댕산책 알림을 허용한 뒤 다시 추가해 주세요.</Text>
            <AppButton label="설정에서 허용하기" variant="secondary" onPress={() => Linking.openSettings()} />
          </View>
        ) : null}
        {available && adding ? <ReminderForm onAdd={add} onCancel={() => { setAdding(false); setBlocked(false); }} /> : null}
        {available && !adding && reminders.length < MAX_PER_DOG ? <AppButton icon="add-outline" label="알림 추가" variant="secondary" onPress={() => setAdding(true)} /> : null}
      </View>
    </AppCard>
  );
}

function ReminderForm({ onAdd, onCancel }: { onAdd: (input: Pick<HealthReminder, 'kind' | 'date' | 'repeat'>) => Promise<void>; onCancel: () => void }) {
  const [kind, setKind] = useState<HealthReminderKind>('heartworm');
  const [repeat, setRepeat] = useState<HealthReminderRepeat>('monthly');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const tomorrow = addDays(new Date(), 1);
  const submit = async () => {
    setSaving(true);
    await onAdd({ kind, repeat, date }).finally(() => setSaving(false));
  };
  return (
    <View style={styles.form}>
      <Choices options={reminderKinds} value={kind} onChange={(value) => { setKind(value); setRepeat(reminderKinds.find((item) => item.value === value)!.repeat); }} />
      <DatePickerField label="다음에 챙길 날" value={date} onChange={setDate} placeholder="다음에 챙길 날을 골라 주세요" min={toDateKey(tomorrow)} max={`${tomorrow.getFullYear() + 3}-12-31`} />
      <Choices options={reminderRepeats} value={repeat} onChange={setRepeat} />
      <Text style={styles.meta}>챙길 날짜와 주기는 동물병원에서 안내받은 대로 정해 주세요. 알림은 이 기기에만 저장돼요.</Text>
      <AppButton label="저장" disabled={!date || saving} onPress={submit} />
      <AppButton label="취소" variant="ghost" onPress={onCancel} />
    </View>
  );
}

function Choices<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.choices}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => onChange(option.value)} style={[styles.choice, selected && styles.choiceActive]}>
            <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  title: { ...typography.body, color: colors.ink, fontWeight: '700' },
  meta: { ...typography.caption, color: colors.inkSoft },
  item: { alignItems: 'center', backgroundColor: colors.healthSoft, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.md },
  copy: { flex: 1, paddingVertical: spacing.sm },
  name: { ...typography.label, color: colors.ink, fontWeight: '700' },
  remove: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  form: { gap: spacing.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 40, paddingHorizontal: spacing.md },
  choiceActive: { backgroundColor: colors.orangeSoft, borderColor: colors.orange },
  choiceText: { ...typography.label, color: colors.inkSoft },
  choiceTextActive: { color: colors.orange },
});
