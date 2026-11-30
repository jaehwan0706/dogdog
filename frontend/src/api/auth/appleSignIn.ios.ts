import * as AppleAuthentication from 'expo-apple-authentication';
import { ApiError } from '../client';

export type AppleCredential = { identityToken: string; authorizationCode: string | null; nickname: string | null };

// iOS 에서만 Apple 로그인을 제공한다 (App Store 심사 가이드라인 4.8). 다른 플랫폼은 appleSignIn.ts
export const isAppleSignInAvailable = () => AppleAuthentication.isAvailableAsync();

// Face ID 등으로 Apple 로그인 → 서버로 보낼 identity token 을 받는다. 사용자가 취소하면 null.
export async function requestAppleCredential(): Promise<AppleCredential | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) {
      throw new ApiError(401, 'SOCIAL_LOGIN_FAILED', 'Apple 로그인에 실패했어요. 다시 시도해 주세요.');
    }
    return {
      identityToken: credential.identityToken,
      authorizationCode: credential.authorizationCode,
      // 이름은 처음 로그인할 때만 온다. 닉네임 후보로만 쓰고, 가입 직후 닉네임 정하기 화면에서 바꿀 수 있다
      nickname: koreanName(credential.fullName),
    };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
}

function koreanName(name: AppleAuthentication.AppleAuthenticationFullName | null): string | null {
  const full = `${name?.familyName ?? ''}${name?.givenName ?? ''}`.trim() || name?.nickname?.trim() || '';
  return full ? full.slice(0, 20) : null;
}
