import { apiRequest } from '../client';
import { withAbsoluteThumbnail } from '../community/communityService';
import type { ClientErrorReport, UsageSummary } from '../insight/insightService';
import type { PostSummary } from '../../types/community';
import type { AdminReport, AdminUser, ReportAction, ReportStatus, UserStatus } from '../../types/moderation';
import type { Order, OrderStatus, PageResponse, Product, ProductCategory, ProductStatus } from '../../types/shop';

// 관리자 전용 API (/admin/**). 서버가 ADMIN 권한을 검사하므로 mock 없이 서버에서만 동작한다.

export type ProductInput = {
  name: string;
  description?: string;
  category: ProductCategory;
  price: number;
  stock: number;
  imageUrl?: string;
  affiliateUrl?: string;
  brand?: string;
  isRocket?: boolean;
  status: ProductStatus;
};

export type PhotoCleanupResult = { checked: number; found: number; failed: number };

export const adminService = {
  getUsage: (days: number) => apiRequest<UsageSummary>('/admin/insights/usage', { query: { days } }),
  getClientErrors: () => apiRequest<ClientErrorReport[]>('/admin/insights/errors'),

  // 예전 사진의 숨은 정보(촬영 위치 등) 확인·정리. 서버가 조금씩 처리하므로 끝날 때까지 이어서 부른다
  async cleanPhotoMetadata(apply: boolean, onProgress: (result: PhotoCleanupResult) => void): Promise<PhotoCleanupResult> {
    const total: PhotoCleanupResult = { checked: 0, found: 0, failed: 0 };
    let cursor: string | null = null;
    do {
      const batch: PhotoCleanupResult & { nextCursor: string | null } = await apiRequest('/admin/photos/metadata-cleanup', { method: 'POST', body: { apply, cursor } });
      total.checked += batch.checked;
      total.found += batch.found;
      total.failed += batch.failed;
      cursor = batch.nextCursor;
      onProgress({ ...total });
    } while (cursor);
    return total;
  },

  getReports: (status?: ReportStatus, page = 0) => apiRequest<PageResponse<AdminReport>>('/admin/reports', { query: { status, page, size: 20 } }),
  resolveReport: (reportId: number, action: ReportAction, memo?: string) =>
    apiRequest<AdminReport>(`/admin/reports/${reportId}`, { method: 'PATCH', body: { action, memo } }),

  getUsers: (query: { status?: UserStatus; keyword?: string; page?: number } = {}) =>
    apiRequest<PageResponse<AdminUser>>('/admin/users', { query: { ...query, size: 20 } }),
  changeUserStatus: (userId: number, status: 'ACTIVE' | 'SUSPENDED') =>
    apiRequest<AdminUser>(`/admin/users/${userId}/status`, { method: 'PATCH', body: { status } }),

  // 모든 지역의 글을 숨긴 글까지 최신순으로
  getPosts: async (query: { keyword?: string; page?: number } = {}) =>
    withAbsoluteThumbnail(await apiRequest<PageResponse<PostSummary>>('/admin/posts', { query: { ...query, size: 20 } })),
  setPostHidden: (postId: number, hidden: boolean) => apiRequest<void>(`/admin/posts/${postId}/visibility`, { method: 'PATCH', body: { hidden } }),
  setFacilityHidden: (facilityId: number, hidden: boolean) => apiRequest<void>(`/admin/facilities/${facilityId}/visibility`, { method: 'PATCH', body: { hidden } }),
  setCommentHidden: (commentId: number, hidden: boolean) => apiRequest<void>(`/admin/comments/${commentId}/visibility`, { method: 'PATCH', body: { hidden } }),

  // 되돌릴 수 없는 삭제. 서버가 이 글·댓글의 검토 대기 신고도 함께 닫는다
  deletePost: (postId: number) => apiRequest<void>(`/admin/posts/${postId}`, { method: 'DELETE' }),
  deleteComment: (commentId: number) => apiRequest<void>(`/admin/comments/${commentId}`, { method: 'DELETE' }),

  getProducts: (query: { status?: ProductStatus; keyword?: string; page?: number } = {}) =>
    apiRequest<PageResponse<Product>>('/admin/products', { query: { ...query, size: 50 } }),
  createProduct: (input: ProductInput) => apiRequest<Product>('/admin/products', { method: 'POST', body: input }),
  updateProduct: (productId: number, input: Partial<ProductInput>) => apiRequest<Product>(`/admin/products/${productId}`, { method: 'PATCH', body: input }),

  getOrders: (status?: OrderStatus, page = 0) => apiRequest<PageResponse<Order>>('/admin/orders', { query: { status, page, size: 20 } }),
  updateShipping: (orderNo: string, status: 'SHIPPING' | 'DELIVERED', courier?: string, trackingNumber?: string) =>
    apiRequest<Order>(`/admin/orders/${orderNo}/shipping`, { method: 'PATCH', body: { status, courier, trackingNumber } }),
};
