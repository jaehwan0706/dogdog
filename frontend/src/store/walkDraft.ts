import type { WalkPoint } from '../types/walk';
import { onAccountReset } from './accountState';
import { deviceJson } from './deviceJson';

// 산책 중 아직 서버에 보내지 못한 좌표. 앱이 꺼지거나 통신이 안 되던 구간을 다시 열었을 때 이어 보낸다.
// 산책을 끝내거나 지우면, 그리고 로그아웃·탈퇴·위치정보 동의 철회 때 지운다
const KEY = 'walk-draft';
type Draft = { userId: number; walkId: number; points: WalkPoint[] };

export const walkDraft = {
  load(userId: number, walkId: number): WalkPoint[] {
    const draft = deviceJson.read<Draft>(KEY);
    return draft?.userId === userId && draft.walkId === walkId && Array.isArray(draft.points) ? draft.points : [];
  },
  save: (userId: number, walkId: number, points: WalkPoint[]) => deviceJson.write(KEY, { userId, walkId, points } satisfies Draft),
  clear: () => deviceJson.remove(KEY),
};

onAccountReset(walkDraft.clear);
