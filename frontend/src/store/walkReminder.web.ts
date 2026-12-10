import { API_BASE_URL } from '../api/client';
import { DEFAULT_REMINDER, parseReminder, type ReminderPermission, type ReminderSettings } from './walkReminderSettings';

// 실제 예약 알림은 앱 전용이다. 서버 없는 개발 미리보기에서는 시간 설정값만 저장한다.
const preview = !API_BASE_URL;
const storageKey = (userId: number) => `dangsanchaek.preview.walkReminder.${userId}`;

export const walkReminder = {
  supported: false,
  load: async (userId: number): Promise<ReminderSettings> => {
    if (!preview) return DEFAULT_REMINDER;
    try {
      const raw = window.localStorage.getItem(storageKey(userId));
      return raw ? parseReminder(raw) : DEFAULT_REMINDER;
    } catch {
      return DEFAULT_REMINDER;
    }
  },
  save: async (userId: number, settings: ReminderSettings) => {
    if (preview) window.localStorage.setItem(storageKey(userId), JSON.stringify(settings));
  },
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  sync: async (_userId: number, _dogName: string | undefined, _hasWalkedToday: () => Promise<boolean>) => {},
  cancelAll: async () => {},
  forget: async (userId: number) => {
    if (preview) {
      try {
        window.localStorage.removeItem(storageKey(userId));
      } catch {
        // 저장소 사용 불가
      }
    }
  },
};
