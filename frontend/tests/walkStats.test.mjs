import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/utils/walkStats.ts';
import { documentTitle } from '../src/navigation/screenTitles.ts';

test('합계 시간은 목록에 보이는 분을 더한 값과 같다', () => {
  // 목록에는 1분, 1분으로 보인다. 초를 그대로 더하면 168초 → 3분이 된다
  const walks = [84, 84].map((durationSeconds) => ({ durationSeconds, distanceMeters: 100 }));
  assert.equal(summarize(walks).durationSeconds, 120);
  assert.equal(summarize(walks).distanceMeters, 200);
});

test('탭 제목은 한글 화면 이름으로 보인다', () => {
  assert.equal(documentTitle('WalkHistory'), '산책 기록 · 댕산책');
  assert.equal(documentTitle('지도'), '지도 · 댕산책');
  assert.equal(documentTitle('UnknownScreen'), '댕산책');
  assert.equal(documentTitle(undefined), '댕산책');
});
