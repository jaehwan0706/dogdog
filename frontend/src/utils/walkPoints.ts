import type { WalkPoint } from '../types/walk';

// 이어서 기록할 때: 서버에 있는 경로 뒤에, 기기에만 남아 있던 좌표를 순서대로 붙인다.
// 보내긴 했는데 응답을 못 받아 양쪽에 다 있는 좌표는 서버 것만 쓴다
export function restoreRoute(saved: WalkPoint[], draft: WalkPoint[]) {
  const lastSaved = saved.at(-1)?.seq ?? -1;
  const unsent = draft.filter((point) => point.seq > lastSaved).sort((a, b) => a.seq - b.seq);
  return { points: [...saved, ...unsent], unsent };
}
