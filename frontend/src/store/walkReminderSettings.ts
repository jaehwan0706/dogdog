export type ReminderSettings = { enabled: boolean; hour: number; minute: number };
export type ReminderPermission = 'granted' | 'blocked';

export const DEFAULT_REMINDER: ReminderSettings = { enabled: false, hour: 18, minute: 0 };

export function parseReminder(raw: string): ReminderSettings {
  try {
    const value = JSON.parse(raw) as Partial<ReminderSettings>;
    const inRange = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;
    return inRange(value.hour, 24) && inRange(value.minute, 60)
      ? { enabled: value.enabled === true, hour: value.hour, minute: value.minute }
      : DEFAULT_REMINDER;
  } catch {
    return DEFAULT_REMINDER;
  }
}
