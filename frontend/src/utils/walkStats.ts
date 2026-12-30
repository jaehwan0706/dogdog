import type { Walk, WalkDog } from '../types/walk';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

// 기기 현지 날짜 "yyyy-MM-dd" (서버의 from·to 파라미터, startedAt 앞 10자리와 같은 형식)
export function toDateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// 이번 주 월요일 0시
export function startOfWeek(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

// 서버 startedAt 은 시간대 없는 현지 시각이라 앞 10자리가 곧 현지 날짜
export const walkDateKey = (walk: Walk) => walk.startedAt.slice(0, 10);

// 시작하자마자 끝낸 기록(0m 등)은 목록에는 남기되 횟수·합계·연속 기록에 넣지 않는다. 서버 Walk.MIN_COUNTED_METERS 와 같은 값
export const MIN_COUNTED_WALK_METERS = 50;
export const isCountedWalk = (walk: Pick<Walk, 'distanceMeters'>) => walk.distanceMeters >= MIN_COUNTED_WALK_METERS;

export function walkParticipants(walk: Pick<Walk, 'dogId' | 'dogName' | 'dogs'>): WalkDog[] {
  return walk.dogs?.length ? walk.dogs : walk.dogId == null ? [] : [{ id: walk.dogId, name: walk.dogName }];
}

export function walkIncludesDog(walk: Walk, dogId: number) {
  return walkParticipants(walk).some(dog => dog.id === dogId);
}

export function participantLabel(participants: WalkDog[], registeredDogs?: { id: number; name: string }[] | null) {
  const names = participants.map(dog => dog.name ?? registeredDogs?.find(item => item.id === dog.id)?.name).filter((name): name is string => !!name);
  if (!names.length) return null;
  return names.length > 3 ? `${names[0]} 외 ${names.length - 1}마리` : names.join(', ');
}

export function homeWalkStatus(walks: Walk[] | null, dogId: number | undefined, today: Date) {
  if (dogId === undefined || !walks?.length) return 'idle';

  const todayKey = toDateKey(today);
  const walkedDays = new Set<string>();
  for (const walk of walks) {
    if (!walkIncludesDog(walk, dogId) || walk.status !== 'FINISHED' || !isCountedWalk(walk)) continue;
    const day = walkDateKey(walk);
    if (day <= todayKey) walkedDays.add(day);
  }

  if (walkedDays.size === 0) return 'idle';

  const walkedToday = walkedDays.has(todayKey);
  const walkedYesterday = walkedDays.has(toDateKey(addDays(today, -1)));
  if (walkedToday && walkedYesterday) return 'consecutive';
  if (!walkedToday && !walkedYesterday) return 'resting';
  return 'idle';
}

// 반려견 산책 소모 칼로리 추정: 체중(kg) × 거리(km) × 0.8. 체중을 모르면 null
export const KCAL_NOTE = '칼로리는 강아지 몸무게와 걸은 거리로 어림한 값이에요.';
export function estimateKcal(distanceMeters: number, weightKg: number | null | undefined) {
  if (!weightKg) return null;
  return Math.round(weightKg * (distanceMeters / 1000) * 0.8);
}

export type DaySummary = {
  dateKey: string;
  // 요일 한 글자 (월, 화, ...)
  day: string;
  count: number;
  distanceMeters: number;
  durationSeconds: number;
};

// 목록에는 산책마다 분 단위로 반올림해 보여주므로, 합계도 같은 분끼리 더해야 목록과 맞는다
const shownSeconds = (walk: Walk) => Math.round(walk.durationSeconds / 60) * 60;

export function summarize(allWalks: Walk[]) {
  const walks = allWalks.filter(isCountedWalk);
  return {
    count: walks.length,
    distanceMeters: walks.reduce((total, walk) => total + walk.distanceMeters, 0),
    durationSeconds: walks.reduce((total, walk) => total + shownSeconds(walk), 0),
  };
}

// 오늘이 속한 주(월~일) 7일의 날짜별 합계
export function weekSummaries(walks: Walk[], today: Date): DaySummary[] {
  const monday = startOfWeek(today);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    const dateKey = toDateKey(date);
    return { dateKey, day: DAY_LABELS[date.getDay()], ...summarize(walks.filter((walk) => walkDateKey(walk) === dateKey)) };
  });
}

// 오늘(오늘 아직 안 걸었으면 어제)부터 거꾸로 하루도 빠짐없이 산책한 날 수
export function walkStreak(walks: Walk[], today: Date) {
  const walked = new Set(walks.filter(isCountedWalk).map(walkDateKey));
  let date = walked.has(toDateKey(today)) ? today : addDays(today, -1);
  let streak = 0;
  while (walked.has(toDateKey(date))) {
    streak += 1;
    date = addDays(date, -1);
  }
  return streak;
}
