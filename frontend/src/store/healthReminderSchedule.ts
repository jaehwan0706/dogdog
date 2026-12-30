// 예방접종·약 알림 날짜 계산 (기기 알림 예약과 분리해 둔 순수 함수)

export const HEALTH_REMINDER_HOUR = 9;
// iOS 는 앱마다 예약을 64건까지만 받는다. 산책(30건)·생일(최대 10건) 알림 몫을 남긴다
export const MAX_HEALTH_ALARMS = 20;

export type HealthReminderKind = 'heartworm' | 'deworm' | 'vaccine' | 'other';
export type HealthReminderRepeat = 'monthly' | 'yearly' | 'none';
// date: 처음 알릴 날 'YYYY-MM-DD'. 반복이면 이 날짜를 기준으로 매달·매년
export type HealthReminder = { id: number; dogId: number; kind: HealthReminderKind; date: string; repeat: HealthReminderRepeat };
export type HealthAlarm = { reminderId: number; date: Date; title: string; body: string };

export const reminderKinds: { value: HealthReminderKind; label: string; repeat: HealthReminderRepeat }[] = [
  { value: 'heartworm', label: '심장사상충 약', repeat: 'monthly' },
  { value: 'vaccine', label: '예방접종', repeat: 'yearly' },
  { value: 'deworm', label: '구충제', repeat: 'monthly' },
  { value: 'other', label: '병원·기타', repeat: 'none' },
];
export const reminderRepeats: { value: HealthReminderRepeat; label: string }[] = [
  { value: 'monthly', label: '매달' },
  { value: 'yearly', label: '매년' },
  { value: 'none', label: '한 번만' },
];
export const reminderKindLabel = (kind: HealthReminderKind) => reminderKinds.find((item) => item.value === kind)?.label ?? '건강';

// 앞으로 알릴 날짜들 (가까운 순). 31일·2월 29일처럼 그달에 없는 날은 그달 마지막 날로
export function nextReminderDates({ date, repeat }: Pick<HealthReminder, 'date' | 'repeat'>, now: Date, count: number): Date[] {
  const [year, month, day] = date.split('-').map(Number);
  const step = repeat === 'yearly' ? 12 : 1;
  const at = (months: number) => {
    const first = new Date(year, month - 1 + months, 1);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return new Date(first.getFullYear(), first.getMonth(), Math.min(day, lastDay), HEALTH_REMINDER_HOUR);
  };
  if (repeat === 'none') return at(0) > now ? [at(0)] : [];

  // 오래전에 등록한 알림도 지난 달 수만큼 건너뛰고 시작한다
  const passed = (now.getFullYear() - year) * 12 + now.getMonth() - (month - 1);
  const dates: Date[] = [];
  for (let index = Math.max(0, Math.floor(passed / step)); dates.length < count; index += 1) {
    const next = at(index * step);
    if (next > now) dates.push(next);
  }
  return dates;
}

// 예약할 알림. 앱을 몇 달 열지 않아도 이어지도록 여러 번치를, 가까운 날짜부터 채운다
export function healthAlarms(reminders: HealthReminder[], dogs: { id: number; name: string }[], now: Date): HealthAlarm[] {
  return reminders.flatMap((reminder) => {
    const dog = dogs.find((item) => item.id === reminder.dogId);
    if (!dog) return [];
    return nextReminderDates(reminder, now, reminder.repeat === 'yearly' ? 1 : 6).map((date) => ({
      reminderId: reminder.id,
      date,
      title: '댕산책',
      body: `오늘은 ${dog.name}의 ${reminderKindLabel(reminder.kind)} 챙기는 날이에요.`,
    }));
  }).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_HEALTH_ALARMS);
}
