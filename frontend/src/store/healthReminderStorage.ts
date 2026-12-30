import { deviceJson } from './deviceJson';
import type { HealthReminder } from './healthReminderSchedule';

// 예방접종·약 알림 목록. 산책·생일 알림 설정처럼 계정별로 이 기기에만 저장하고 서버로 보내지 않는다
const name = (userId: number) => `health-reminders-${userId}`;

export const healthReminderStorage = {
  load: (userId: number) => deviceJson.read<HealthReminder[]>(name(userId)) ?? [],
  save: (userId: number, reminders: HealthReminder[]) => deviceJson.write(name(userId), reminders),
  clear: (userId: number) => deviceJson.remove(name(userId)),
};
