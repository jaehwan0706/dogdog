// 반려견 생일 알림 날짜 계산 (기기 알림 예약과 분리해 둔 순수 함수)

export const BIRTHDAY_HOUR = 9;

export type BirthdayDog = { id: number; name: string; birthDate: string | null };
export type BirthdayAlarm = { dogId: number; date: Date; title: string; body: string };

// 'YYYY-MM-DD' → 연·월(1~12)·일. 형식이 틀리면 null
function parseBirthDate(value: string | null) {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { year, month, day } : null;
}

// 2월 29일생은 평년에 2월 28일로
function birthdayIn(year: number, month: number, day: number) {
  const lastDay = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, lastDay), BIRTHDAY_HOUR, 0);
}

// 반려견마다 다가오는 생일 1건 (오늘 오전 9시가 지났으면 내년). 태어난 해의 생일(0살)은 건너뛴다
export function nextBirthdayAlarms(dogs: BirthdayDog[], now: Date): BirthdayAlarm[] {
  const alarms: BirthdayAlarm[] = [];
  for (const dog of dogs) {
    const birth = parseBirthDate(dog.birthDate);
    if (!birth) continue;
    let year = now.getFullYear();
    let date = birthdayIn(year, birth.month, birth.day);
    if (date <= now) date = birthdayIn(++year, birth.month, birth.day);
    const age = year - birth.year;
    if (age < 1) continue;
    alarms.push({
      dogId: dog.id,
      date,
      title: '댕산책 🎂',
      body: `오늘은 ${dog.name}의 ${age}번째 생일이에요! 생일 축하 산책 어때요? 🐾`,
    });
  }
  return alarms;
}
