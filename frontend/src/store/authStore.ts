import { useSyncExternalStore } from 'react';
import type { TokenResponse, User } from '../types/auth';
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
  clear() {
    session = null;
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
