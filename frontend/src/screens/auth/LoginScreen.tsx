import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService } from '../../api/auth/authService';
import { AppButton } from '../../components/AppButton';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { BrandWordmark } from '../../components/BrandWordmark';
import { AppleLoginButton } from '../../components/auth/AppleLoginButton';
import type { LegalDocId } from '../../legal';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';
import { SignUpScreen } from './SignUpScreen';
import { LegalDocumentScreen } from '../legal/LegalDocumentScreen';
import { colors, radius, spacing, typography } from '../../theme';
import type { SocialProvider } from '../../types/auth';

type AuthMode = 'landing' | 'emailLogin' | 'signUp';
const welcomeDog = require('../../../assets/home-dog-idle.png');

// 로그인에 성공하면 authStore 에 세션이 저장되고, App 이 그걸 보고 메인 화면으로 바꾼다
export function LoginScreen() {
  const [mode, setMode] = useState<AuthMode>('landing');
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialBusy, setSocialBusy] = useState(false);
  // 로그인 전에도 이용약관·개인정보처리방침을 앱 화면으로 볼 수 있다 (Android 뒤로가기로 닫힘)
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null);

  useEffect(() => {
    if (!legalDoc) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setLegalDoc(null);
      return true;
    });
    return () => subscription.remove();
  }, [legalDoc]);

  // 로그인 창을 닫거나 취소하면 조용히 원래 화면으로 돌아온다
  const loginWithSocial = async (provider: SocialProvider | 'apple') => {
    if (socialBusy) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      await (provider === 'apple' ? authService.appleLogin() : authService.socialLogin(provider));
    } catch (e) {
      setSocialError(e instanceof Error ? e.message : '소셜 로그인에 실패했어요.');
    } finally {
      setSocialBusy(false);
    }
  };

  if (legalDoc) {
    return <LegalDocumentScreen doc={legalDoc} onBack={() => setLegalDoc(null)} />;
  }

  if (mode === 'signUp') {
    return <SignUpScreen onBack={() => setMode('landing')} onSwitch={() => setMode('emailLogin')} />;
  }

  if (mode === 'emailLogin') {
    return <EmailLoginScreen onBack={() => setMode('landing')} onSwitch={() => setMode('signUp')} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.hero}>
            <BrandWordmark />
            <View style={styles.heroArt}>
              <View style={styles.heroBackdrop} />
              <Image accessible={false} source={welcomeDog} resizeMode="contain" style={styles.heroDog} />
            </View>
            <View style={styles.heroCopy}>
              <Text accessibilityRole="header" style={styles.heroTitle}>우리 동네, 함께 걷는 길</Text>
              <Text style={styles.description}>반려견과 함께한 산책을 기록해 보세요.</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <AppleLoginButton disabled={socialBusy} onPress={() => loginWithSocial('apple')} />
            <SocialButton disabled={socialBusy} icon="logo-google" label="Google로 계속하기" onPress={() => loginWithSocial('google')} />
            <SocialButton disabled={socialBusy} icon="chatbubble-ellipses-outline" label="카카오로 계속하기" onPress={() => loginWithSocial('kakao')} />
            <SocialButton disabled={socialBusy} icon="mail-outline" label="이메일로 로그인" onPress={() => setMode('emailLogin')} />
            <Pressable accessibilityRole="button" onPress={() => setMode('signUp')} style={styles.signupLink}>
              <Text style={styles.signupText}>계정이 없나요? <Text style={styles.signupAccent}>회원가입</Text></Text>
            </Pressable>
            {socialError ? <Text style={styles.errorText}>{socialError}</Text> : null}
            {socialBusy ? <Text style={styles.loginHint}>인증을 취소하려면 열린 창의 닫기 또는 뒤로가기를 눌러주세요.</Text> : null}
          </View>

          <Text style={styles.legal}>
            만 14세 이상만 가입할 수 있어요. 계속하면{' '}
            <Text accessibilityRole="link" onPress={() => setLegalDoc('terms')} style={styles.legalLink}>이용약관</Text>
            {' '}및{' '}
            <Text accessibilityRole="link" onPress={() => setLegalDoc('privacy')} style={styles.legalLink}>개인정보처리방침</Text>
            에 동의하게 됩니다.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function EmailLoginScreen({ onBack, onSwitch }: { onBack: () => void; onSwitch: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = email.trim() !== '' && password !== '';

  // 이 화면은 React Navigation 바깥의 로컬 상태로 열리므로 안드로이드 뒤로가기를 직접 처리한다.
  useEffect(() => {
    if (forgot) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [forgot, onBack]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await authService.login({ email: email.trim(), password });
    } catch (e) {
      // 성공하면 App 이 로그인 화면을 내리므로 실패했을 때만 상태를 되돌린다
      setError(e instanceof Error ? e.message : '로그인하지 못했어요.');
      setSubmitting(false);
    }
  };

  if (forgot) return <ForgotPasswordScreen initialEmail={email.trim()} onBack={() => setForgot(false)} />;

  return (
    <SafeAreaView style={styles.safeArea}>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.formPage}>
            <Pressable accessibilityLabel="로그인 방법 선택으로 돌아가기" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back-outline" size={22} color={colors.ink} />
              <Text style={styles.backButtonText}>로그인 방법 선택</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>이메일로 로그인</Text>
            <Text style={styles.formDescription}>댕산책에 다시 오신 것을 환영해요.</Text>
            <View style={styles.formFields}>
              <TextInput autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} placeholder="이메일" placeholderTextColor={colors.inkFaint} style={styles.input} value={email} />
              <TextInput onChangeText={setPassword} onSubmitEditing={canSubmit && !submitting ? submit : undefined} placeholder="비밀번호" placeholderTextColor={colors.inkFaint} secureTextEntry style={styles.input} value={password} />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <AppButton disabled={!canSubmit || submitting} label={submitting ? '잠시만요…' : '로그인'} onPress={submit} />
            </View>
            <Pressable accessibilityRole="button" onPress={() => setForgot(true)} style={styles.forgotLink}>
              <Text style={styles.forgotText}>비밀번호를 잊으셨나요?</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onSwitch} style={styles.switchLink}>
              <Text style={styles.signupText}>계정이 없나요? <Text style={styles.signupAccent}>회원가입</Text></Text>
            </Pressable>
          </View>
        </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function SocialButton({ icon, label, disabled = false, onPress }: { icon: 'logo-google' | 'chatbubble-ellipses-outline' | 'mail-outline'; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.socialButton, disabled && styles.disabled, pressed && styles.pressed]}>
      <Ionicons name={icon} size={19} color={colors.inkSoft} />
      <Text style={styles.socialText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ivory },
  scroll: { flexGrow: 1, padding: spacing.xl },
  content: { alignSelf: 'center', gap: spacing.xxl, justifyContent: 'center', maxWidth: 460, width: '100%', flexGrow: 1 },
  hero: { gap: spacing.md },
  heroArt: { alignItems: 'center', justifyContent: 'center' },
  heroBackdrop: { backgroundColor: colors.orangeSoft, borderRadius: radius.pill, height: 128, position: 'absolute', width: 128 },
  heroDog: { height: 156, width: 156 },
  heroCopy: { gap: spacing.xs },
  heroTitle: { ...typography.display, color: colors.ink, fontSize: 26, lineHeight: 34, textAlign: 'center' },
  title: { ...typography.display, color: colors.ink },
  description: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
  actions: { gap: spacing.sm },
  socialButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', minHeight: 50, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  socialText: { ...typography.body, color: colors.ink, flexShrink: 1, fontWeight: '700' },
  signupLink: { alignItems: 'center', paddingVertical: spacing.sm },
  signupText: { ...typography.body, color: colors.inkSoft },
  signupAccent: { color: colors.orange, fontWeight: '700' },
  legal: { ...typography.caption, color: colors.inkFaint, textAlign: 'center' },
  legalLink: { color: colors.inkSoft, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
  formPage: { alignSelf: 'center', maxWidth: 460, width: '100%' },
  backButton: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.section, minHeight: 44 },
  backButtonText: { ...typography.body, color: colors.ink, fontWeight: '700' },
  formDescription: { ...typography.body, color: colors.inkSoft, marginTop: spacing.sm },
  formFields: { gap: spacing.sm, marginTop: spacing.section },
  input: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 52, paddingHorizontal: spacing.lg },
  switchLink: { alignItems: 'center', marginTop: spacing.xl },
  forgotLink: { alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, minHeight: 44 },
  forgotText: { ...typography.label, color: colors.inkSoft, textDecorationLine: 'underline' },
  errorText: { ...typography.caption, color: colors.danger, textAlign: 'center' },
  loginHint: { ...typography.caption, color: colors.inkSoft, textAlign: 'center' },
  disabled: { opacity: 0.5 },
});
