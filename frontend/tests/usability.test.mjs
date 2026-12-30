import test from 'node:test';
import assert from 'node:assert/strict';
import { homeWalkStatus, summarize, walkStreak } from '../src/utils/walkStats.ts';
import { dogWeightError } from '../src/utils/dogRules.ts';
import { healthAlarms, MAX_HEALTH_ALARMS, nextReminderDates } from '../src/store/healthReminderSchedule.ts';

const walk = (day, distanceMeters) => ({ startedAt: `2026-12-${day}T08:00:00`, distanceMeters, durationSeconds: 24, status: 'FINISHED', dogId: 1, dogName: '콩이' });
const keys = (dates) => dates.map((d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);

test('0m 산책은 횟수·합계·연속 기록에 넣지 않는다', () => {
  const walks = [walk(30, 0), walk(30, 49), walk(29, 50)];
  assert.equal(summarize(walks).count, 1);
  assert.equal(summarize(walks).distanceMeters, 50);
  const today = new Date(2026, 11, 30);
  assert.equal(walkStreak(walks, today), 1);
  assert.equal(walkStreak([walk(30, 0)], today), 0);
  assert.equal(homeWalkStatus([walk(30, 0)], 1, today), 'idle');
});

test('몸무게는 서버가 받는 범위만 통과한다', () => {
  for (const ok of ['', '8.5', '0.1', '150']) assert.equal(dogWeightError(ok), null, ok);
  for (const bad of ['999', '0', '150.01', 'abc', '1.234', '-3', '.']) assert.notEqual(dogWeightError(bad), null, bad);
});

test('매달 알림은 그달에 없는 날이면 마지막 날에 울린다', () => {
  const dates = nextReminderDates({ date: '2027-01-31', repeat: 'monthly' }, new Date(2026, 11, 30), 3);
  assert.deepEqual(keys(dates), ['2027-1-31', '2027-2-28', '2027-3-31']);
});

test('지난 날짜로 등록한 알림도 다음 날짜부터 이어진다', () => {
  assert.deepEqual(keys(nextReminderDates({ date: '2025-03-10', repeat: 'monthly' }, new Date(2026, 11, 10, 9, 0, 1), 1)), ['2027-1-10']);
  assert.deepEqual(keys(nextReminderDates({ date: '2025-12-30', repeat: 'yearly' }, new Date(2026, 11, 30, 8), 1)), ['2026-12-30']);
  assert.deepEqual(keys(nextReminderDates({ date: '2024-02-29', repeat: 'yearly' }, new Date(2026, 11, 30), 1)), ['2027-2-28']);
  assert.deepEqual(nextReminderDates({ date: '2026-12-01', repeat: 'none' }, new Date(2026, 11, 30), 1), []);
});

test('예약은 기기 한도 안에서 가까운 날짜부터, 지운 반려견은 뺀다', () => {
  const reminders = Array.from({ length: 6 }, (_, i) => ({ id: i, dogId: 1, kind: 'heartworm', date: `2027-01-0${i + 1}`, repeat: 'monthly' }));
  const alarms = healthAlarms([...reminders, { ...reminders[0], id: 9, dogId: 2 }], [{ id: 1, name: '콩이' }], new Date(2026, 11, 30));
  assert.equal(alarms.length, MAX_HEALTH_ALARMS);
  assert.equal(alarms[0].body, '오늘은 콩이의 심장사상충 약 챙기는 날이에요.');
  assert.ok(alarms.every((alarm, i) => i === 0 || alarms[i - 1].date <= alarm.date));
  assert.ok(alarms.every((alarm) => alarm.reminderId !== 9));
});
