// Apple 로그인 버튼은 iOS 에서만 보인다 (AppleLoginButton.ios.tsx). Android·웹에서는 아무것도 그리지 않는다.
export function AppleLoginButton(_props: { disabled?: boolean; onPress: () => void }) {
  return null;
}
