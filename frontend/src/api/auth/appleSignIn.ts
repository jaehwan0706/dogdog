// Apple 로그인은 iOS 에서만 제공한다 (appleSignIn.ios.ts). Android·웹에서는 버튼이 보이지 않는다.
export type AppleCredential = { identityToken: string; authorizationCode: string | null; nickname: string | null };

export const isAppleSignInAvailable = async () => false;

export async function requestAppleCredential(): Promise<AppleCredential | null> {
  return null;
}
