import { onAccountReset } from './accountState';

// 웹은 보안 저장소가 없어 localStorage 를 쓴다. 차단된 브라우저에서는 저장 없이 동작한다. (규칙은 lastLocationStorage.ts 와 같음)
const KEY = 'dangsanchaek.lastLocation';

export type SavedLocation = { latitude: number; longitude: number };

export const lastLocationStorage = {
  load: async (userId: number): Promise<SavedLocation | null> => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const value = JSON.parse(raw) as Partial<SavedLocation & { userId: number }>;
      return value.userId === userId && typeof value.latitude === 'number' && typeof value.longitude === 'number'
        ? { latitude: value.latitude, longitude: value.longitude }
        : null;
    } catch {
      return null;
    }
  },
  save: async (userId: number, { latitude, longitude }: SavedLocation) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ userId, latitude, longitude }));
    } catch {
      // 저장이 막혀 있어도 지도는 동작한다
    }
  },
  clear: async () => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      // 저장소 접근 불가: 지울 값도 없음
    }
  },
};

onAccountReset(lastLocationStorage.clear);
