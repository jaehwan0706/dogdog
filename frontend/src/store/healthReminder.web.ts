import type { ReminderPermission } from './walkReminderSettings';

// 실제 예약 알림은 앱 전용
export const healthReminder = {
  supported: false,
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  sync: async (_userId: number, _dogs: { id: number; name: string }[]) => {},
  cancelAll: async () => {},
};
