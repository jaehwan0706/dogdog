import type { BirthdayDog } from './birthdaySchedule';
import type { ReminderPermission } from './walkReminderSettings';

// 웹은 기기 예약 알림이 없어 아무 일도 하지 않는다
export const birthdayReminder = {
  supported: false,
  isEnabled: async (_userId: number) => false,
  setEnabled: async (_userId: number, _enabled: boolean) => {},
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  sync: async (_userId: number, _dogs: BirthdayDog[]) => {},
  cancelAll: async () => {},
  forget: async (_userId: number) => {},
};
