import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { syncWalkReminder } from '../../hooks/useWalkReminderSync';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { authStore } from '../../store/authStore';
import { useMainDog } from '../../store/dogStore';
import { walkReminder } from '../../store/walkReminder';
import type { ReminderSettings } from '../../store/walkReminderSettings';
import { colors, radius, spacing, typography } from '../../theme';
import { notify } from '../../utils/dialog';

const MINUTE_STEP = 10;

// 매일 산책 알림 켜기/끄기와 시간
export function WalkReminderScreen({ navigation }: ProfileScreenProps<'WalkReminder'>) {
  const dogName = useMainDog()?.name;
  const userId = authStore.getSession()!.user.id;
  const [settings, setSettings] = useState<ReminderSettings | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    walkReminder.load(userId).then(setSettings);
  }, [userId]);

  const change = async (next: ReminderSettings) => {
    const previous = settings;
    setSettings(next);
    try {
      await walkReminder.save(userId, next);
      syncWalkReminder(dogName);
    } catch {
      setSettings(previous);
      notify('알림 설정을 저장하지 못했어요');
    }
  };

  const toggle = async (enabled: boolean) => {
    if (!settings) return;
    if (enabled && (await walkReminder.requestPermission()) !== 'granted') {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    await change({ ...settings, enabled });
  };

  const shift = (minutes: number) => {
    if (!settings) return;
    const total = (settings.hour * 60 + settings.minute + minutes + 24 * 60) % (24 * 60);
    change({ ...settings, hour: Math.floor(total / 60), minute: total % 60 });
  };

  return (
    <Screen title="산책 알림" onBack={navigation.goBack}>
      {settings ? (
        <AppCard>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={styles.label}>매일 산책 알림</Text>
              <Text style={styles.body}>오늘 산책 기록이 있으면 알리지 않아요.</Text>
            </View>
            <Switch accessibilityLabel="매일 산책 알림" value={settings.enabled} onValueChange={toggle} trackColor={{ true: colors.orange, false: colors.line }} />
          </View>
          {settings.enabled ? (
            <View style={styles.time}>
              <Stepper label="시" value={String(settings.hour).padStart(2, '0')} onMinus={() => shift(-60)} onPlus={() => shift(60)} />
              <Stepper label="분" value={String(settings.minute).padStart(2, '0')} onMinus={() => shift(-MINUTE_STEP)} onPlus={() => shift(MINUTE_STEP)} />
            </View>
          ) : null}
        </AppCard>
      ) : null}
      {blocked ? (
        <AppCard>
          <View style={styles.blocked}>
            <Text style={styles.body}>알림이 꺼져 있어요. 기기 설정에서 댕산책 알림을 허용한 뒤 다시 켜 주세요.</Text>
            <AppButton label="설정에서 허용하기" variant="secondary" onPress={() => Linking.openSettings()} />
          </View>
        </AppCard>
      ) : null}
      <Text style={styles.body}>30일 동안 앱을 열지 않으면 알림이 멈추고, 다시 열면 이어져요.</Text>
    </Screen>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} 줄이기`} onPress={onMinus} style={styles.stepButton}>
        <Ionicons name="remove-outline" size={20} color={colors.ink} />
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.value}>{value}{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} 늘리기`} onPress={onPlus} style={styles.stepButton}>
        <Ionicons name="add-outline" size={20} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  copy: { flex: 1, gap: 2 },
  label: { ...typography.body, color: colors.ink, fontWeight: '700' },
  body: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  time: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, justifyContent: 'center', marginTop: spacing.lg },
  stepper: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  stepButton: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 44, justifyContent: 'center', width: 44 },
  value: { ...typography.heading, color: colors.ink, minWidth: 52, textAlign: 'center' },
  blocked: { gap: spacing.md },
});
