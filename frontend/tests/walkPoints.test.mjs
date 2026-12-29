import assert from 'node:assert/strict';
import test from 'node:test';
import { restoreRoute } from '../src/utils/walkPoints.ts';

const points = (...seqs) => seqs.map((seq) => ({ seq, latitude: 37.5 + seq * 0.0001, longitude: 127, recordedAtMs: seq * 1000 }));
const seqs = (list) => list.map((point) => point.seq);

test('기기에 남은 좌표만 서버 경로 뒤에 붙인다', () => {
  const { points: route, unsent } = restoreRoute(points(0, 1, 2), points(1, 2, 3, 4));
  assert.deepEqual(seqs(route), [0, 1, 2, 3, 4]);
  assert.deepEqual(seqs(unsent), [3, 4]);
});

test('한 번도 못 보낸 산책과 남은 좌표가 없는 산책', () => {
  assert.deepEqual(seqs(restoreRoute([], points(0, 1)).points), [0, 1]);
  assert.deepEqual(restoreRoute(points(0, 1), []).unsent, []);
});
