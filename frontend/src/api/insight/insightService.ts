import { apiRequest } from '../client';

export type ClientErrorInput = {
  message: string;
  stack?: string;
  // 오류가 난 화면 이름 (글 번호 같은 값은 넣지 않는다)
  screen?: string;
  platform: 'ios' | 'android' | 'web';
  appVersion: string;
  // 앱이 멈춘 오류인지
  fatal: boolean;
};

export type ClientErrorReport = ClientErrorInput & { id: number; occurrences: number; firstSeenAt: string; lastSeenAt: string };

// 최근 days 일 동안 가입한 회원이 어디까지 이용했는지 (InsightDtos.UsageResponse)
export type UsageSummary = {
  days: number;
  signups: number;
  withdrawn: number;
  dogRegistered: number;
  walkCompleted: number;
  returnEligible: number;
  returned: number;
  visitTrackedFrom: string | null;
};

export const insightService = {
  sendErrors: (errors: ClientErrorInput[]) => apiRequest<void>('/client-errors', { method: 'POST', body: { errors } }),
};
