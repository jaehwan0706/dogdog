import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService } from '../../api/auth/authService';
import { AppButton } from '../../components/AppButton';
import { AGE_CHECK_LABEL, CheckRow } from '../../components/CheckRow';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { colors, radius, spacing, typography } from '../../theme';
import { EMAIL_REGEX, PASSWORD_REGEX, PASSWORD_RULE_TEXT } from '../../utils/authRules';

// 이메일 가입: 이메일·비밀번호·닉네임
export function SignUpScreen({ onBack, onSwitch }: { onBack: () => void; onSwitch: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [nickname, setNickname] = useState('');
  const [ageOk, setAgeOk] = useState(false);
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

  const emailOk = EMAIL_REGEX.test(email.trim());
  const passwordOk = PASSWORD_REGEX.test(password);
  const mismatch = passwordAgain !== '' && password !== passwordAgain;
  const nicknameOk = nickname.trim().length >= 2 && nickname.trim().length <= 20;
  const canSubmit = emailOk && passwordOk && password === passwordAgain && nicknameOk && ageOk;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await authService.signup({ email: email.trim(), password, nickname: nickname.trim() });
    } catch (e) {
      setError(e instanceof Error ? e.message : '가입하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.page}>
            <Pressable accessibilityLabel="로그인 방법 선택으로 돌아가기" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back-outline" size={22} color={colors.ink} />
              <Text style={styles.backButtonText}>로그인 방법 선택</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>계정 만들기</Text>
            <Text style={styles.description}>이메일로 댕산책을 시작해보세요.</Text>

            <View style={styles.fields}>
              <TextInput
                accessibilityLabel="이메일"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
                keyboardType="email-address"
                maxLength={255}
                onChangeText={setEmail}
                placeholder="이메일"
                placeholderTextColor={colors.inkFaint}
                style={styles.input}
                textContentType="emailAddress"
                value={email}
              />
              <TextInput accessibilityLabel="비밀번호" onChangeText={setPassword} placeholder="비밀번호 (영문+숫자 8자 이상)" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={password} />
              {password !== '' && !passwordOk ? <Text style={styles.warning}>{PASSWORD_RULE_TEXT}</Text> : null}
              <TextInput accessibilityLabel="비밀번호 확인" onChangeText={setPasswordAgain} placeholder="비밀번호 확인" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} textContentType="newPassword" value={passwordAgain} />
              {mismatch ? <Text style={styles.warning}>비밀번호가 서로 달라요.</Text> : null}
              <TextInput accessibilityLabel="닉네임" autoCapitalize="none" autoCorrect={false} maxLength={20} onChangeText={setNickname} placeholder="닉네임 (2~20자)" placeholderTextColor={colors.inkFaint} style={styles.input} value={nickname} />
              <CheckRow label={AGE_CHECK_LABEL} checked={ageOk} onChange={setAgeOk} />
              <AppButton label={busy ? '잠시만요…' : '회원가입'} disabled={!canSubmit || busy} onPress={submit} />
              {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            </View>

            <Pressable accessibilityRole="button" onPress={onSwitch} style={styles.switchLink}>
              <Text style={styles.switchText}>이미 계정이 있나요? <Text style={styles.switchAccent}>로그인</Text></Text>
            </Pressable>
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
  description: { ...typography.body, color: colors.inkSoft, marginTop: spacing.sm },
  fields: { gap: spacing.sm, marginTop: spacing.section },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 52, paddingHorizontal: spacing.lg },
  warning: { ...typography.label, color: colors.danger },
  error: { ...typography.label, color: colors.danger, textAlign: 'center' },
  switchLink: { alignItems: 'center', marginTop: spacing.xl },
  switchText: { ...typography.body, color: colors.inkSoft },
  switchAccent: { color: colors.orange, fontWeight: '700' },
});
