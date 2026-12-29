import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { isMockAuth } from '../../api/auth/authService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { syncBirthdayReminder } from '../../hooks/useBirthdayReminderSync';
import { syncWalkReminder } from '../../hooks/useWalkReminderSync';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { authStore } from '../../store/authStore';
import { birthdayReminder } from '../../store/birthdayReminder';
import { useDogs, useSelectedDog } from '../../store/dogStore';
import { pushNotifications } from '../../store/pushNotifications';
import { walkReminder } from '../../store/walkReminder';
import type { ReminderSettings } from '../../store/walkReminderSettings';
import { colors, radius, spacing, typography } from '../../theme';
import { notify } from '../../utils/dialog';
import { withJosa } from '../../utils/format';

const MINUTE_STEP = 10;

// 알림 설정: 매일 산책 알림(켜기/끄기와 시간), 반려견 생일 알림, 댓글·모집 신청 푸시
export function WalkReminderScreen({ navigation }: ProfileScreenProps<'WalkReminder'>) {
  const selectedDog = useSelectedDog();
  const { dogs } = useDogs();
  const multipleDogs = (dogs?.length ?? 0) > 1;
  const userId = authStore.getSession()!.user.id;
  const [settings, setSettings] = useState<ReminderSettings | null>(null);
  const [birthdayEnabled, setBirthdayEnabled] = useState<boolean | null>(null);
  const [push, setPush] = useState(() => pushNotifications.load(userId));
  const [savingPush, setSavingPush] = useState(false);
  const [blocked, setBlocked] = useState(false);
  // 서버 없이 실행하는 웹 미리보기에서만 기존 시간 설정 UI를 체험할 수 있다.
  const preview = Platform.OS === 'web' && isMockAuth;
  const canConfigureWalk = walkReminder.supported || preview;
  const canConfigureBirthday = birthdayReminder.supported || preview;

  useEffect(() => {
    walkReminder.load(userId).then(setSettings);
    birthdayReminder.isEnabled(userId).then(setBirthdayEnabled);
  }, [userId]);

  const toggleBirthday = async (enabled: boolean) => {
    if (!canConfigureBirthday) return;
    if (enabled && !preview && (await birthdayReminder.requestPermission()) !== 'granted') {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setBirthdayEnabled(enabled);
    try {
      await birthdayReminder.setEnabled(userId, enabled);
      syncBirthdayReminder();
    } catch {
      setBirthdayEnabled(!enabled);
      notify('알림 설정을 저장하지 못했어요');
    }
  };
  const canConfigurePush = pushNotifications.supported || preview;
  const togglePush = async (kind: 'comments' | 'recruits', enabled: boolean) => {
    if (enabled && !preview && (await pushNotifications.requestPermission()) !== 'granted') {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    const next = { comments: push.comments, recruits: push.recruits, [kind]: enabled };
    setSavingPush(true);
    setPush(next);
    try {
      await pushNotifications.change(userId, next);
    } catch (e) {
      setPush(push);
      notify('알림 설정을 저장하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSavingPush(false);
    }
  };

  const birthdayDogs = (dogs ?? []).filter((dog) => dog.birthDate);

  const change = async (next: ReminderSettings) => {
    const previous = settings;
    setSettings(next);
    try {
      await walkReminder.save(userId, next);
      syncWalkReminder(selectedDog?.name, selectedDog?.id);
    } catch {
      setSettings(previous);
      notify('알림 설정을 저장하지 못했어요');
    }
  };

  const toggle = async (enabled: boolean) => {
    if (!settings || !canConfigureWalk) return;
    if (enabled && !preview && (await walkReminder.requestPermission()) !== 'granted') {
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
    <Screen title="알림 설정" onBack={navigation.goBack}>
      {settings ? (
        <AppCard>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={styles.label}>매일 산책 알림</Text>
              <Text style={styles.body}>
                {multipleDogs && selectedDog
                  ? `오늘 ${withJosa(selectedDog.name, '이', '가')} 산책한 기록이 있으면 알리지 않아요. 홈에서 고른 반려견 기준이에요.`
                  : '오늘 산책 기록이 있으면 알리지 않아요.'}
              </Text>
            </View>
            <Switch accessibilityLabel="매일 산책 알림" disabled={!canConfigureWalk} value={settings.enabled} onValueChange={toggle} trackColor={{ true: colors.orange, false: colors.line }} />
          </View>
          {settings.enabled ? (
            <View style={styles.time}>
              <Stepper label="시" value={String(settings.hour).padStart(2, '0')} onMinus={() => shift(-60)} onPlus={() => shift(60)} />
              <Stepper label="분" value={String(settings.minute).padStart(2, '0')} onMinus={() => shift(-MINUTE_STEP)} onPlus={() => shift(MINUTE_STEP)} />
            </View>
          ) : null}
        </AppCard>
      ) : null}
      {birthdayEnabled !== null ? (
        <AppCard>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={styles.label}>반려견 생일 알림</Text>
              <Text style={styles.body}>
                {birthdayDogs.length > 0
                  ? `생일 아침 9시에 알려 드려요. (${birthdayDogs.map((dog) => dog.name).join(', ')})`
                  : '반려견 정보에 생일을 입력하면 생일 아침 9시에 알려 드려요.'}
              </Text>
            </View>
            <Switch accessibilityLabel="반려견 생일 알림" disabled={!canConfigureBirthday} value={birthdayEnabled} onValueChange={toggleBirthday} trackColor={{ true: colors.orange, false: colors.line }} />
          </View>
        </AppCard>
      ) : null}
      <AppCard>
        <View style={styles.pushRows}>
          <PushRow label="댓글 알림" body="내 글에 댓글이 달리거나 내 댓글에 답글이 달리면 알려 드려요." disabled={!canConfigurePush || savingPush} value={push.comments} onChange={(enabled) => togglePush('comments', enabled)} />
          <PushRow label="참여 신청 알림" body="내 산책메이트·케어 품앗이 글에 신청이 오면 알려 드려요." disabled={!canConfigurePush || savingPush} value={push.recruits} onChange={(enabled) => togglePush('recruits', enabled)} />
        </View>
      </AppCard>
      {blocked ? (
        <AppCard>
          <View style={styles.blocked}>
            <Text style={styles.body}>알림이 꺼져 있어요. 기기 설정에서 댕산책 알림을 허용한 뒤 다시 켜 주세요.</Text>
            <AppButton label="설정에서 허용하기" variant="secondary" onPress={() => Linking.openSettings()} />
          </View>
        </AppCard>
      ) : null}
      <Text style={styles.body}>{walkReminder.supported ? '산책 알림은 30일 동안 앱을 열지 않으면 멈추고, 다시 열면 이어져요.' : preview ? '웹 미리보기에서는 알림 설정을 체험할 수 있어요. 실제 알림은 휴대폰 앱에서만 받아요.' : '웹에서는 알림을 지원하지 않아요. 휴대폰 앱에서 설정해 주세요.'}</Text>
    </Screen>
  );
}

function PushRow({ label, body, value, disabled, onChange }: { label: string; body: string; value: boolean; disabled: boolean; onChange: (enabled: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
      <Switch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={onChange} trackColor={{ true: colors.orange, false: colors.line }} />
    </View>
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
  pushRows: { gap: spacing.lg },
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
