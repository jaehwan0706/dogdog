import { onAccountReset } from './accountState';
import * as SecureStore from 'expo-secure-store';

// 마지막으로 받은 내 위치. 다음에 지도를 열 때 서울시청 대신 여기서 시작한다 (기기에만 저장, 서버로 보내지 않음).
// 어느 계정의 위치인지 함께 저장해 다른 계정에서는 쓰지 않는다. 로그아웃·탈퇴·동의 철회 때 지운다.
const KEY = 'dangsanchaek.lastLocation';

export type SavedLocation = { latitude: number; longitude: number };

export const lastLocationStorage = {
  load: async (userId: number): Promise<SavedLocation | null> => {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      return raw ? parseSavedLocation(raw, userId) : null;
    } catch {
      return null;
    }
  },
  save: (userId: number, { latitude, longitude }: SavedLocation) =>
    SecureStore.setItemAsync(KEY, JSON.stringify({ userId, latitude, longitude })).catch(() => {}),
  clear: () => SecureStore.deleteItemAsync(KEY).catch(() => {}),
};

function parseSavedLocation(raw: string, userId: number): SavedLocation | null {
  const value = JSON.parse(raw) as Partial<SavedLocation & { userId: number }>;
  return value.userId === userId && typeof value.latitude === 'number' && typeof value.longitude === 'number'
    ? { latitude: value.latitude, longitude: value.longitude }
    : null;
}

onAccountReset(lastLocationStorage.clear);
