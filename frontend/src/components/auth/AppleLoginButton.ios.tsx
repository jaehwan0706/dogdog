import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { isAppleSignInAvailable } from '../../api/auth/appleSignIn';
import { radius } from '../../theme';

// 애플 디자인 가이드에 맞는 기본 "Apple로 계속하기" 버튼. 이 기기에서 Apple 로그인을 쓸 수 없으면 숨긴다.
export function AppleLoginButton({ disabled = false, onPress }: { disabled?: boolean; onPress: () => void }) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    isAppleSignInAvailable().then(setAvailable).catch(() => setAvailable(false));
  }, []);

  if (!available) return null;
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={radius.lg}
      style={[styles.button, disabled && styles.disabled]}
      onPress={() => {
        if (!disabled) onPress();
      }}
    />
  );
}

const styles = StyleSheet.create({
  button: { height: 50, width: '100%' },
  disabled: { opacity: 0.5 },
});
