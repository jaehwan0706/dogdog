import { useSyncExternalStore } from 'react';
import type { TokenResponse, User } from '../types/auth';
import { resetAccountState } from './accountState';
import { tokenStorage } from './tokenStorage';

// 로그인 세션(토큰 + 사용자). Refresh Token 만 기기에 저장하고, 앱을 켤 때 authService.restoreSession 이 세션을 복구한다.
export type AuthSession = { accessToken: string; refreshToken: string; user: User };

let session: AuthSession | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export const authStore = {
  getSession: () => session,
  setSession(response: TokenResponse) {
    const currentUser = session?.user.id === response.user.id ? session.user : undefined;
    const nicknameSetupRequired = response.user.nicknameSetupRequired
      ?? currentUser?.nicknameSetupRequired
      ?? (response.isNewUser && response.user.provider !== 'LOCAL');
    // 다른 계정으로 바뀌면 이전 계정의 상태를 먼저 비운다
    if (session && session.user.id !== response.user.id) resetAccountState();
    session = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      user: { ...response.user, nicknameSetupRequired },
    };
    tokenStorage.save(response.refreshToken);
    emit();
  },
  // 토큰은 그대로 두고 사용자 정보만 바꾼다 (예: 닉네임 변경)
  updateUser(user: User) {
    if (!session) return;
    session = { ...session, user };
    emit();
  },
  // 로그아웃·탈퇴·세션 만료. 화면(위치 추적 포함)은 세션이 비면 App 이 모두 내리고, 화면 밖에 남는 상태는 여기서 지운다
  clear() {
    session = null;
    resetAccountState();
    tokenStorage.remove();
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useAuthSession() {
  return useSyncExternalStore(authStore.subscribe, authStore.getSession, authStore.getSession);
}
