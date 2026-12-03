import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService } from '../../api/auth/authService';
import { ApiError } from '../../api/client';
import { AppButton } from '../../components/AppButton';
import { colors, radius, spacing, typography } from '../../theme';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 서버 AuthDtos.PASSWORD_REGEX 와 같은 규칙
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)\S{8,64}$/;

type SentCode = { expiresAt: number; resendAt: number };

// 이메일 가입: 이메일 → 인증코드 → 비밀번호·닉네임. 인증이 끝나야 다음 입력이 열린다
export function SignUpScreen({ onBack, onSwitch }: { onBack: () => void; onSwitch: () => void }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<SentCode | null>(null);
  const [code, setCode] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  // 이 화면은 React Navigation 바깥의 로컬 상태로 열리므로 안드로이드 뒤로가기를 직접 처리한다.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  const waiting = sent !== null && token === null;
  useEffect(() => {
    if (!waiting) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [waiting]);

  const secondsLeft = sent ? Math.max(0, Math.ceil((sent.expiresAt - now) / 1000)) : 0;
  const resendIn = sent ? Math.max(0, Math.ceil((sent.resendAt - now) / 1000)) : 0;
  const emailOk = EMAIL_REGEX.test(email.trim());
  const passwordOk = PASSWORD_REGEX.test(password);
  const mismatch = passwordAgain !== '' && password !== passwordAgain;
  const nicknameOk = nickname.trim().length >= 2 && nickname.trim().length <= 20;
  const canSubmit = token !== null && passwordOk && password === passwordAgain && nicknameOk;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : fallback);
      // 인증 토큰이 만료됐으면(30분) 처음부터 다시 인증한다
      if (e instanceof ApiError && e.code === 'EMAIL_VERIFICATION_REQUIRED') {
        resetVerification();
        setError('이메일 인증이 만료됐어요. 인증코드를 다시 받아 주세요.');
      }
      if (e instanceof ApiError && e.code === 'EMAIL_CODE_TOO_MANY_ATTEMPTS') setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resetVerification = () => {
    setSent(null);
    setCode('');
    setToken(null);
    setError(null);
  };

  const sendCode = () => run(async () => {
    const result = await authService.sendEmailCode(email.trim());
    const sentAt = Date.now();
    setNow(sentAt);
    setCode('');
    setSent({ expiresAt: sentAt + result.expiresInSeconds * 1000, resendAt: sentAt + result.resendAfterSeconds * 1000 });
  }, '인증코드를 보내지 못했어요.');

  const verifyCode = () => run(async () => {
    const result = await authService.verifyEmailCode(email.trim(), code);
    setToken(result.verificationToken);
  }, '인증코드를 확인하지 못했어요.');

  const submit = () => run(async () => {
    await authService.signup({ email: email.trim(), password, nickname: nickname.trim(), emailVerificationToken: token! });
  }, '가입하지 못했어요.');

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior="padding" style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.page}>
            <Pressable accessibilityLabel="로그인 방법 선택으로 돌아가기" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back-outline" size={22} color={colors.ink} />
              <Text style={styles.backButtonText}>로그인 방법 선택</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>계정 만들기</Text>
            <Text style={styles.description}>이메일을 인증하고 댕산책을 시작해보세요.</Text>

            <View style={styles.fields}>
              <View style={styles.inline}>
                <TextInput
                  accessibilityLabel="이메일"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!sent && !busy}
                  keyboardType="email-address"
                  maxLength={255}
                  onChangeText={setEmail}
                  placeholder="이메일"
                  placeholderTextColor={colors.inkFaint}
                  style={[styles.input, styles.grow, sent && styles.locked]}
                  textContentType="emailAddress"
                  value={email}
                />
                {sent ? <AppButton label="수정" variant="ghost" disabled={busy} onPress={resetVerification} /> : null}
              </View>
              {!sent ? <AppButton label={busy ? '보내는 중…' : '인증코드 받기'} disabled={!emailOk || busy} onPress={sendCode} /> : null}

              {waiting ? (
                <>
                  <Text style={styles.hint}>인증코드를 보냈어요. 메일이 안 보이면 스팸함을 확인해 주세요. 계속 오지 않으면 이미 가입한 이메일인지 확인해 주세요.</Text>
                  <View style={styles.inline}>
                    <TextInput
                      accessibilityLabel="인증코드 6자리"
                      autoComplete="one-time-code"
                      keyboardType="number-pad"
                      maxLength={6}
                      onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
                      placeholder="인증코드 6자리"
                      placeholderTextColor={colors.inkFaint}
                      style={[styles.input, styles.grow]}
                      textContentType="oneTimeCode"
                      value={code}
                    />
                    <Text accessibilityLabel={`남은 시간 ${secondsLeft}초`} style={styles.timer}>{formatTimer(secondsLeft)}</Text>
                  </View>
                  {secondsLeft === 0 ? <Text style={styles.warning}>인증코드가 만료됐어요. 다시 받아 주세요.</Text> : null}
                  <AppButton label={busy ? '확인 중…' : '인증하기'} disabled={code.length !== 6 || secondsLeft === 0 || busy} onPress={verifyCode} />
                  <AppButton label={resendIn > 0 ? `재발송 (${resendIn}초 후)` : '재발송'} variant="ghost" disabled={resendIn > 0 || busy} onPress={sendCode} />
                </>
              ) : null}

              {token ? (
                <>
                  <Text style={styles.success}>이메일 인증이 끝났어요.</Text>
                  <TextInput accessibilityLabel="비밀번호" onChangeText={setPassword} placeholder="비밀번호 (영문+숫자 8자 이상)" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={password} />
                  {password !== '' && !passwordOk ? <Text style={styles.warning}>영문과 숫자를 넣어 공백 없이 8~64자로 정해 주세요.</Text> : null}
                  <TextInput accessibilityLabel="비밀번호 확인" onChangeText={setPasswordAgain} placeholder="비밀번호 확인" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={passwordAgain} />
                  {mismatch ? <Text style={styles.warning}>비밀번호가 서로 달라요.</Text> : null}
                  <TextInput accessibilityLabel="닉네임" autoCapitalize="none" autoCorrect={false} maxLength={20} onChangeText={setNickname} placeholder="닉네임 (2~20자)" placeholderTextColor={colors.inkFaint} style={styles.input} value={nickname} />
                  <AppButton label={busy ? '잠시만요…' : '회원가입'} disabled={!canSubmit || busy} onPress={submit} />
                </>
              ) : null}
              {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            </View>

            <Pressable accessibilityRole="button" onPress={onSwitch} style={styles.switchLink}>
              <Text style={styles.switchText}>이미 계정이 있나요? <Text style={styles.switchAccent}>로그인</Text></Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function formatTimer(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ivory },
  scroll: { flexGrow: 1, padding: spacing.xl },
  page: { alignSelf: 'center', maxWidth: 460, width: '100%' },
  backButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.section, minHeight: 44 },
  backButtonText: { ...typography.body, color: colors.ink, fontWeight: '700' },
  title: { ...typography.display, color: colors.ink },
  description: { ...typography.body, color: colors.inkSoft, marginTop: spacing.sm },
  fields: { gap: spacing.sm, marginTop: spacing.section },
  inline: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 52, paddingHorizontal: spacing.lg },
  locked: { backgroundColor: colors.ivorySoft, color: colors.inkSoft },
  timer: { ...typography.body, color: colors.danger, fontVariant: ['tabular-nums'], fontWeight: '700', minWidth: 44, textAlign: 'right' },
  hint: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  success: { ...typography.label, color: colors.success },
  warning: { ...typography.label, color: colors.danger },
  error: { ...typography.label, color: colors.danger, textAlign: 'center' },
  switchLink: { alignItems: 'center', marginTop: spacing.xl },
  switchText: { ...typography.body, color: colors.inkSoft },
  switchAccent: { color: colors.orange, fontWeight: '700' },
});
