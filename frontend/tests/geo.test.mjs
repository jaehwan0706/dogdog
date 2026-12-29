import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceMeters, fitRoute, isRouteGap, routeMeters, shareableRoute } from '../src/utils/geo.ts';

// 서버 DistanceTest 와 같은 값. 위도 0.001도 ≈ 111.2m
const point = (latitude, recordedAtMs = null, longitude = 127) => ({ latitude, longitude, recordedAtMs });
const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);

test('끊긴 구간은 거리에서 뺀다', () => {
  near(routeMeters([point(37.5, 0), point(37.501, 60_000), point(37.511, 360_000), point(37.512, 420_000)]), 222.4, 0.5);
});

test('오래 쉬었어도 가까우면 이어 더하고, 시각이 없으면 그대로 더한다', () => {
  near(routeMeters([point(37.5, 0), point(37.5002, 600_000)]), 22.2, 0.1);
  near(routeMeters([point(37.5), point(37.51)]), 1112, 1);
  assert.equal(isRouteGap(point(37.5, 0), point(37.501, 60_000)), false);
});

test('공유 경로는 출발·도착 주변을 숨긴다', () => {
  const route = Array.from({ length: 21 }, (_, i) => point(37.5 + i * 0.0005, i * 30_000));
  const lines = shareableRoute(route);
  assert.equal(lines.length, 1);
  assert.ok(lines[0].every((p) => distanceMeters(route[0], p) >= 200 && distanceMeters(route.at(-1), p) >= 200));
  assert.ok(lines[0].length > 8);
});

test('도중에 집 앞을 지나면 그 구간도 빠지고, 짧은 산책은 경로가 남지 않는다', () => {
  const out = Array.from({ length: 11 }, (_, i) => point(37.5 + i * 0.0005, i * 30_000));
  const back = Array.from({ length: 21 }, (_, i) => point(37.505 - i * 0.0005, (11 + i) * 30_000));
  const home = Array.from({ length: 11 }, (_, i) => point(37.495 + i * 0.0005, (32 + i) * 30_000));
  const lines = shareableRoute([...out, ...back, ...home]);
  assert.equal(lines.length, 2);
  assert.deepEqual(shareableRoute(out.slice(0, 5)), []);
  assert.deepEqual(shareableRoute([]), []);
});

test('공유 이미지 경로는 칸 안에 비율대로 들어간다', () => {
  // 북쪽으로 1000m, 동쪽으로 약 500m
  const east = 0.0045 / Math.cos((37.5 * Math.PI) / 180);
  const segments = fitRoute([[point(37.5), point(37.509), point(37.509, null, 127 + east)]], 200, 100, 4);
  assert.equal(segments.length, 2);
  near(segments[0].length, 100, 0.01);
  near(segments[1].length, 52, 0.1);
  near(segments[0].angle, -Math.PI / 2, 1e-9);
  near(segments[0].x, 76, 0.1);
  assert.deepEqual(fitRoute([], 200, 100, 4), []);
});
