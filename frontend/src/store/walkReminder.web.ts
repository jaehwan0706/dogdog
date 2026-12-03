import { DEFAULT_REMINDER, type ReminderPermission, type ReminderSettings } from './walkReminderSettings';

// 웹은 기기 예약 알림이 없어 아무 일도 하지 않는다 (설정 메뉴도 숨긴다)
export const walkReminder = {
  supported: false,
  load: async (_userId: number): Promise<ReminderSettings> => DEFAULT_REMINDER,
  save: async (_userId: number, _settings: ReminderSettings) => {},
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  sync: async (_userId: number, _dogName: string | undefined, _hasWalkedToday: () => Promise<boolean>) => {},
  cancelAll: async () => {},
  forget: async (_userId: number) => {},
};
