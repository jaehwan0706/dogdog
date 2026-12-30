import type { PageResponse } from '../../types/shop';
import { isMockAuth } from '../auth/authService';
import { apiRequest } from '../client';

export type NoticeSummary = { id: number; title: string; createdAt: string };
export type Notice = NoticeSummary & { content: string; updatedAt: string };
export type NoticeInput = { title: string; content: string };

const emptyPage: PageResponse<NoticeSummary> = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false };

// 운영자 공지. 읽기는 모든 회원, 쓰기·수정·삭제는 서버가 관리자인지 검사한다
export const noticeService = {
  getNotices: (page = 0, size = 20): Promise<PageResponse<NoticeSummary>> =>
    isMockAuth ? Promise.resolve(emptyPage) : apiRequest('/notices', { query: { page, size } }),
  getNotice: (id: number) => apiRequest<Notice>(`/notices/${id}`),
  create: (input: NoticeInput) => apiRequest<Notice>('/admin/notices', { method: 'POST', body: input }),
  update: (id: number, input: NoticeInput) => apiRequest<Notice>(`/admin/notices/${id}`, { method: 'PUT', body: input }),
  remove: (id: number) => apiRequest<void>(`/admin/notices/${id}`, { method: 'DELETE' }),
};
