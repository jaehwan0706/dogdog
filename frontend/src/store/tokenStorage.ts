import * as SecureStore from 'expo-secure-store';

// 앱(iOS Keychain / Android Keystore)에 Refresh Token 을 보관한다. 웹은 tokenStorage.web.ts 가 대신 쓰임.
// Access Token 은 저장하지 않고 앱을 켤 때 Refresh Token 으로 새로 발급받는다.
const KEY = 'dangsanchaek.refreshToken';
// 화면을 끈 산책 중에도 토큰이 재발급된다. 기본값은 잠긴 동안 저장이 막혀, 앱이 꺼지면 로그인이 풀리므로
// 기기를 켜고 한 번 잠금을 푼 뒤에는 읽고 쓸 수 있게 한다
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

export const tokenStorage = {
  load: () => SecureStore.getItemAsync(KEY).catch(() => null),
  save: (token: string) => SecureStore.setItemAsync(KEY, token, OPTIONS).catch(() => {}),
  remove: () => SecureStore.deleteItemAsync(KEY).catch(() => {}),
};
