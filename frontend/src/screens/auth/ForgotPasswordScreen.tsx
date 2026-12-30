import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService } from '../../api/auth/authService';
import { AppButton } from '../../components/AppButton';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { LoadState } from '../../components/LoadState';
import { useAsyncData } from '../../hooks/useAsyncData';
import { colors, radius, spacing, typography } from '../../theme';
import { EMAIL_REGEX, PASSWORD_REGEX, PASSWORD_RULE_TEXT } from '../../utils/authRules';

const SUPPORT_EMAIL = 'daengsanchaeg@gmail.com';

// 비밀번호 찾기: 메일로 받은 6자리 코드와 새 비밀번호를 넣으면 바로 로그인된다
export function ForgotPasswordScreen({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const available = useAsyncData(() => authService.isPasswordResetAvailable(), []);
  const [email, setEmail] = useState(initialEmail);
  // 코드를 보낸 이메일. 있으면 코드·새 비밀번호 입력 단계
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 이 화면은 React Navigation 바깥의 로컬 상태로 열리므로 안드로이드 뒤로가기를 직접 처리한다.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  const emailOk = EMAIL_REGEX.test(email.trim());
  const passwordOk = PASSWORD_REGEX.test(password);
  const canReset = /^\d{6}$/.test(code) && passwordOk && password === passwordAgain;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (target: string) => run(async () => {
    const { resendAfterSeconds } = await authService.sendPasswordResetCode(target);
    setSentTo(target);
    setCode('');
    setWaitSeconds(resendAfterSeconds);
  });

  const reset = () => run(async () => {
    if (!sentTo) return;
    await authService.resetPassword({ email: sentTo, code, newPassword: password });
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <Pressable accessibilityLabel="로그인으로 돌아가기" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back-outline" size={22} color={colors.ink} />
            <Text style={styles.backButtonText}>로그인</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>비밀번호 찾기</Text>

          {available.loading || available.error ? (
            <LoadState loading={available.loading} error={available.error} onRetry={available.reload} />
          ) : !available.data ? (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>지금은 앱에서 비밀번호를 찾을 수 없어요</Text>
              <Text selectable style={styles.description}>{`가입한 이메일로 ${SUPPORT_EMAIL} 에 문의해 주세요.`}</Text>
            </View>
          ) : !sentTo ? (
            <View style={styles.fields}>
              <Text style={styles.description}>가입한 이메일로 인증코드를 보내드려요.</Text>
              <TextInput accessibilityLabel="이메일" autoCapitalize="none" autoCorrect={false} editable={!busy} keyboardType="email-address" maxLength={255} onChangeText={setEmail} placeholder="이메일" placeholderTextColor={colors.inkFaint} style={styles.input} textContentType="emailAddress" value={email} />
              <AppButton label={busy ? '보내는 중…' : '인증코드 받기'} disabled={!emailOk || busy} onPress={() => sendCode(email.trim())} />
              {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
              <Text style={styles.hint}>카카오·Google·Apple로 가입했다면 비밀번호가 없어요. 로그인 화면에서 가입한 방법으로 로그인해 주세요.</Text>
            </View>
          ) : (
            <View style={styles.fields}>
              <Text style={styles.description}>{`${sentTo} 로 가입한 계정이 있으면 인증코드를 보냈어요. 5분 안에 입력해 주세요.`}</Text>
              <TextInput accessibilityLabel="인증코드" editable={!busy} keyboardType="number-pad" maxLength={6} onChangeText={(value) => setCode(value.replace(/\D/g, ''))} placeholder="인증코드 6자리" placeholderTextColor={colors.inkFaint} style={styles.input} textContentType="oneTimeCode" value={code} />
              <TextInput accessibilityLabel="새 비밀번호" editable={!busy} onChangeText={setPassword} placeholder="새 비밀번호 (영문+숫자 8자 이상)" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={password} />
              {password !== '' && !passwordOk ? <Text style={styles.warning}>{PASSWORD_RULE_TEXT}</Text> : null}
              <TextInput accessibilityLabel="새 비밀번호 확인" editable={!busy} onChangeText={setPasswordAgain} placeholder="새 비밀번호 확인" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={passwordAgain} />
              {passwordAgain !== '' && password !== passwordAgain ? <Text style={styles.warning}>비밀번호가 서로 달라요.</Text> : null}
              <AppButton label={busy ? '잠시만요…' : '비밀번호 바꾸고 로그인'} disabled={!canReset || busy} onPress={reset} />
              {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
              <AppButton variant="ghost" label={waitSeconds > 0 ? `코드 다시 받기 (${waitSeconds}초 뒤)` : '코드 다시 받기'} disabled={busy || waitSeconds > 0} onPress={() => sendCode(sentTo)} />
              <Text style={styles.hint}>메일이 안 보이면 스팸함을 확인해 주세요. 비밀번호를 바꾸면 다른 기기에서는 로그아웃돼요.</Text>
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ivory },
  scroll: { flexGrow: 1, padding: spacing.xl },
  page: { alignSelf: 'center', maxWidth: 460, width: '100%' },
  backButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.section, minHeight: 44 },
  backButtonText: { ...typography.body, color: colors.ink, fontWeight: '700' },
  title: { ...typography.display, color: colors.ink },
  description: { ...typography.body, color: colors.inkSoft },
  notice: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, marginTop: spacing.xl, padding: spacing.lg },
  noticeTitle: { ...typography.body, color: colors.ink, fontWeight: '700' },
  fields: { gap: spacing.sm, marginTop: spacing.lg },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 52, paddingHorizontal: spacing.lg },
  warning: { ...typography.label, color: colors.danger },
  error: { ...typography.label, color: colors.danger, textAlign: 'center' },
  hint: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
});
