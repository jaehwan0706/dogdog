import assert from 'node:assert/strict';
import test from 'node:test';
import { createRouteFilter, routeMeters } from '../src/utils/geo.ts';

// 북쪽으로 x m, 동쪽으로 y m
const START = Date.UTC(2026, 11, 1);
const fix = (second, north, east = 0, accuracy = 5) => ({
  latitude: 37.5 + north / 111_195, longitude: 127 + east / 88_215, accuracy, timestamp: START + second * 1000,
});
const record = (fixes, start = null) => {
  const filter = createRouteFilter(start);
  return fixes.filter((item) => filter.accept(item)).map((item) => ({ ...item, recordedAtMs: item.timestamp }));
};
const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const maxKmh = (route) => Math.max(0, ...route.slice(1).map((p, i) => (routeMeters([route[i], p]) / (p.recordedAtMs - route[i].recordedAtMs)) * 3600));
// 항상 같은 값이 나오는 흔들림 (-1 ~ 1)
const wobble = (i) => Math.sin(i * 12.9898) * Math.cos(i * 4.1414);

test('걷는 거리는 그대로 기록한다', () => {
  const route = record(Array.from({ length: 121 }, (_, s) => fix(s, s * 1.3 + wobble(s) * 1.5, wobble(s + 500) * 1.5)));
  near(routeMeters(route), 156, 15);
  assert.ok(maxKmh(route) < 7);
});

test('잠깐 튀었다 돌아온 위치는 버린다', () => {
  const route = record(Array.from({ length: 61 }, (_, s) => fix(s, s * 1.2, s === 20 || s === 21 ? 18 : 0)));
  assert.ok(route.every((p) => Math.abs(p.longitude - 127) < 1e-9));
  near(routeMeters(route), 72, 6);
});

test('시작 직후 위치가 자리를 잡으며 움직인 것은 빠른 이동으로 남지 않는다', () => {
  const route = record(Array.from({ length: 61 }, (_, s) => fix(s, (s < 2 ? 0 : 12) + s * 0.3)));
  assert.ok(maxKmh(route) < 7, String(maxKmh(route)));
});

test('뛰어도 거리가 빠지지 않는다', () => {
  const route = record(Array.from({ length: 121 }, (_, s) => fix(s, s * 3.2 + wobble(s))));
  near(routeMeters(route), 384, 20);
  // 위치가 띄엄띄엄 와도 같다
  near(routeMeters(record(Array.from({ length: 41 }, (_, i) => fix(i * 3, i * 9.6)))), 384, 20);
});

test('걷다가 뛰기 시작해도 이어서 기록한다', () => {
  const at = (s) => (s < 60 ? s * 1.2 : 72 + (s - 60) * 3);
  near(routeMeters(record(Array.from({ length: 121 }, (_, s) => fix(s, at(s))))), 252, 15);
});

test('같은 위치가 두 번 오거나 오차가 크면 넣지 않고, 시각이 없는 예전 기록 뒤에도 이어진다', () => {
  assert.equal(record([fix(0, 0), fix(0, 10), fix(5, 8, 0, 40)]).length, 1);
  assert.equal(record([fix(10, 20)], { latitude: 37.5, longitude: 127, recordedAtMs: null }).length, 1);
});
