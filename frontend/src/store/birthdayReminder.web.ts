import { API_BASE_URL } from '../api/client';
import type { BirthdayDog } from './birthdaySchedule';
import type { ReminderPermission } from './walkReminderSettings';

// 실제 예약 알림은 앱 전용. 개발 미리보기에서만 설정값을 저장한다.
const preview = !API_BASE_URL;
const storageKey = (userId: number) => `dangsanchaek.preview.birthdayReminder.${userId}`;

export const birthdayReminder = {
  supported: false,
  isEnabled: async (userId: number) => {
    if (!preview) return false;
    try {
      return window.localStorage.getItem(storageKey(userId)) === 'on';
    } catch {
      return false;
    }
  },
  setEnabled: async (userId: number, enabled: boolean) => {
    if (preview) window.localStorage.setItem(storageKey(userId), enabled ? 'on' : 'off');
  },
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  sync: async (_userId: number, _dogs: BirthdayDog[]) => {},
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
