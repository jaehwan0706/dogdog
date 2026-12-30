import { apiRequest } from '../client';

export type PushSettings = {
  // 내 글의 댓글, 내 댓글의 답글
  comments: boolean;
  // 내 산책메이트·케어 품앗이 글의 참여 신청
  recruits: boolean;
};

export const pushService = {
  // 이 기기의 토큰과 알림 종류를 저장한다. 둘 다 끄면 서버가 토큰을 지운다
  register: (token: string, settings: PushSettings) =>
    apiRequest<void>('/users/me/push-token', { method: 'PUT', body: { token, ...settings } }),
};
