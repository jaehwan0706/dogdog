import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { authService } from './src/api/auth/authService';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { LoadState } from './src/components/LoadState';
import { LocationConsentHost } from './src/components/location/LocationConsentHost';
import { useBirthdayReminderSync } from './src/hooks/useBirthdayReminderSync';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { useHealthReminderSync } from './src/hooks/useHealthReminderSync';
import { useWalkReminderSync } from './src/hooks/useWalkReminderSync';
import { legalDocFromWebPath } from './src/legal';
import { RootNavigator } from './src/navigation/RootNavigator';
import { LegalDocumentScreen } from './src/screens/legal/LegalDocumentScreen';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { NicknameSetupScreen } from './src/screens/auth/NicknameSetupScreen';
import { DogOnboardingScreen } from './src/screens/dog/DogOnboardingScreen';
import { useAuthSession } from './src/store/authStore';
import { dogStore, useDogs } from './src/store/dogStore';
import { walkTracking } from './src/store/walkTracking';
import { colors } from './src/theme';
import type { Dog } from './src/types/dog';
import { flushErrors, installErrorReporter } from './src/utils/errorReporter';

installErrorReporter();

// 웹에서 소셜 로그인 팝업이 /auth/callback 으로 돌아오면 결과를 원래 창에 넘기고 팝업을 닫는다 (앱에서는 아무 일도 안 함)
WebBrowser.maybeCompleteAuthSession();

// 웹 /privacy, /account-deletion 주소로 들어오면 로그인 없이 문서만 보여준다 (스토어 등록용 공개 주소)
const WEB_LEGAL_DOC = legalDocFromWebPath();

export default function App() {
  if (WEB_LEGAL_DOC) {
    return (
      <SafeAreaProvider>
        <LegalDocumentScreen doc={WEB_LEGAL_DOC} />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    );
  }
  return <ErrorBoundary><MainApp /></ErrorBoundary>;
}

function MainApp() {
  // 로그인/회원가입 성공 시 세션이 생기고, 토큰 재발급까지 실패하면 비워져 로그인 화면으로 돌아온다
  const session = useAuthSession();
  const [restoring, setRestoring] = useState(true);

  // 저장된 로그인 복구가 끝나기 전에 로그인 화면이 깜빡이지 않도록 기다린다
  useEffect(() => {
    // 지난 실행에서 산책 중에 앱이 꺼졌으면 남은 위치 기록을 멈춘다. 산책 화면에서 이어서 기록하면 다시 켜진다
    walkTracking.stop();
    authService.restoreSession().finally(() => setRestoring(false));
  }, []);

  // SafeAreaView 는 이 Provider 안에서만 동작 (웹은 없으면 "No safe area value available" 오류)
  return (
    <SafeAreaProvider>
      {restoring
        ? <View style={styles.center}><LoadState fill loading loadingText="로그인 정보를 확인하는 중이에요" /></View>
        : !session
          ? <LoginScreen />
          : <SignedInApp key={session.user.id} nicknameSetupRequired={session.user.nicknameSetupRequired === true} />}
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

function SignedInApp({ nicknameSetupRequired }: { nicknameSetupRequired: boolean }) {
  const { dogs, error } = useDogs();
  useWalkReminderSync();
  useBirthdayReminderSync();
  useHealthReminderSync();
  usePushNotifications();

  useEffect(() => {
    flushErrors();
    dogStore.load();
    return () => dogStore.reset();
  }, []);

  if (dogs === null) {
    return (
      <View style={styles.center}>
        <LoadState fill loading={!error} error={error} onRetry={() => dogStore.load()} loadingText="반려견 정보를 불러오는 중이에요" />
      </View>
    );
  }
  return <SignedInFlow dogs={dogs} nicknameSetupRequired={nicknameSetupRequired} />;
}

function SignedInFlow({ dogs, nicknameSetupRequired }: { dogs: Dog[]; nicknameSetupRequired: boolean }) {
  // 목록을 처음 불러온 뒤 온보딩 진입 여부를 결정한다. 첫 반려견을 저장해도
  // 사용자가 등록을 마치기 전에는 닉네임/홈 화면으로 자동 이동하지 않는다.
  const [dogOnboardingActive, setDogOnboardingActive] = useState(() => dogs.length === 0 || nicknameSetupRequired);

  useEffect(() => {
    if (dogs.length === 0) setDogOnboardingActive(true);
  }, [dogs.length]);

  if (dogOnboardingActive || dogs.length === 0) {
    return <DogOnboardingScreen dogs={dogs} continuesToNickname={nicknameSetupRequired} onComplete={() => setDogOnboardingActive(false)} />;
  }
  if (nicknameSetupRequired) return <NicknameSetupScreen />;
  return (
    <>
      <RootNavigator />
      <LocationConsentHost />
    </>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', backgroundColor: colors.ivory, flex: 1, justifyContent: 'center' },
});
