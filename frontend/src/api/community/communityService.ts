import { ApiError, apiRequest, toAbsoluteUrl } from '../client';
import { isMockAuth } from '../auth/authService';
import { appendPhoto } from '../photoUpload';
import { regionService } from '../region/regionService';
import { authStore } from '../../store/authStore';
import { dogStore } from '../../store/dogStore';
import type { PageResponse } from '../../types/shop';
import type { PickedPhoto } from '../../types/photoPin';
import type { Comment, LikeResult, ParticipationResult, PostCategory, PostCreateInput, PostTopic, PostDetail, PostSummary, PostUpdateInput, RegionScope, UploadedPostImage } from '../../types/community';

// scope 를 주면 내 시(CITY) / 내 동네(DONG) 글만. 동네를 설정하지 않았으면 서버가 REGION_REQUIRED 오류를 준다.
// ALL 은 관리자만 (지역 상관없이 전체, 관리자가 아니면 403)
export type PostQuery = { scope?: RegionScope; category?: PostCategory; topic?: PostTopic; keyword?: string; page?: number };

export type CommunityService = {
  getPosts: (query?: PostQuery) => Promise<PageResponse<PostSummary>>;
  getMyPosts: (page?: number) => Promise<PageResponse<PostSummary>>;
  getPost: (postId: number) => Promise<PostDetail>;
  // 사진 1장을 올리고 key 를 받는다. 글을 등록·수정할 때 imageKeys 에 넣는다
  uploadImage: (photo: PickedPhoto) => Promise<UploadedPostImage>;
  createPost: (input: PostCreateInput) => Promise<PostDetail>;
  updatePost: (postId: number, input: PostUpdateInput) => Promise<PostDetail>;
  deletePost: (postId: number) => Promise<void>;
  like: (postId: number) => Promise<LikeResult>;
  unlike: (postId: number) => Promise<LikeResult>;
  // 케어 품앗이는 면책 동의(liabilityAgreed)가 있어야 서버가 받아준다
  join: (postId: number, liabilityAgreed?: boolean) => Promise<ParticipationResult>;
  leave: (postId: number) => Promise<ParticipationResult>;
  getComments: (postId: number) => Promise<Comment[]>;
  createComment: (postId: number, content: string, parentId?: number) => Promise<Comment>;
  deleteComment: (commentId: number) => Promise<void>;
};

// 사진 주소는 서버가 상대 경로("/files/...")로 줄 수 있어 API 주소를 붙인다
export function withAbsoluteThumbnail(page: PageResponse<PostSummary>): PageResponse<PostSummary> {
  return { ...page, content: page.content.map((post) => (post.thumbnailUrl ? { ...post, thumbnailUrl: toAbsoluteUrl(post.thumbnailUrl) } : post)) };
}

function withAbsoluteImages(post: PostDetail): PostDetail {
  return { ...post, imageUrls: post.imageUrls.map(toAbsoluteUrl) };
}

async function imageFormData(photo: PickedPhoto) {
  const form = new FormData();
  await appendPhoto(form, photo);
  return form;
}

const httpCommunityService: CommunityService = {
  getPosts: async ({ scope, category, topic, keyword, page = 0 } = {}) =>
    withAbsoluteThumbnail(await apiRequest<PageResponse<PostSummary>>('/posts', { query: { scope, category, topic, keyword, page, size: 20 } })),
  getMyPosts: async (page = 0) => withAbsoluteThumbnail(await apiRequest<PageResponse<PostSummary>>('/users/me/posts', { query: { page, size: 20 } })),
  getPost: async (postId) => withAbsoluteImages(await apiRequest<PostDetail>(`/posts/${postId}`)),
  uploadImage: async (photo) => {
    const image = await apiRequest<UploadedPostImage>('/posts/images', { method: 'POST', body: await imageFormData(photo) });
    return { ...image, url: toAbsoluteUrl(image.url) };
  },
  createPost: async (input) => withAbsoluteImages(await apiRequest<PostDetail>('/posts', { method: 'POST', body: input })),
  updatePost: async (postId, input) => withAbsoluteImages(await apiRequest<PostDetail>(`/posts/${postId}`, { method: 'PATCH', body: input })),
  deletePost: (postId) => apiRequest<void>(`/posts/${postId}`, { method: 'DELETE' }),
  like: (postId) => apiRequest<LikeResult>(`/posts/${postId}/likes`, { method: 'POST' }),
  unlike: (postId) => apiRequest<LikeResult>(`/posts/${postId}/likes`, { method: 'DELETE' }),
  join: (postId, liabilityAgreed) => apiRequest<ParticipationResult>(`/posts/${postId}/participants`, { method: 'POST', body: { liabilityAgreed: !!liabilityAgreed } }),
  leave: (postId) => apiRequest<ParticipationResult>(`/posts/${postId}/participants`, { method: 'DELETE' }),
  getComments: (postId) => apiRequest<Comment[]>(`/posts/${postId}/comments`),
  createComment: (postId, content, parentId) => apiRequest<Comment>(`/posts/${postId}/comments`, { method: 'POST', body: { content, parentId } }),
  deleteComment: (commentId) => apiRequest<void>(`/comments/${commentId}`, { method: 'DELETE' }),
};

// ---- 서버 없이 실행할 때: 메모리 저장 (앱을 켜 있는 동안만 유지) ----
type MockPost = PostDetail & { comments: Comment[] };
const mockPosts: MockPost[] = [];
let mockId = 1;

function me() {
  const user = authStore.getSession()!.user;
  return { id: user.id, nickname: user.nickname, profileImageUrl: user.profileImageUrl };
}

function findPost(postId: number) {
  const post = mockPosts.find((item) => item.id === postId);
  if (!post) throw new Error('게시글을 찾을 수 없어요.');
  return post;
}

function toSummary({ content, imageUrls, imageKeys, comments, mine, participating, nationwide, updatedAt, ...post }: MockPost): PostSummary {
  return { ...post, contentPreview: content.length > 100 ? `${content.slice(0, 100)}…` : content, thumbnailUrl: imageUrls[0] ?? null };
}

function page<T>(content: T[]): PageResponse<T> {
  return { content, page: 0, size: content.length, totalElements: content.length, totalPages: 1, hasNext: false };
}

function participation(post: MockPost): ParticipationResult {
  return { postId: post.id, participating: post.participating, participantCount: post.recruit!.participantCount, maxParticipants: post.recruit!.maxParticipants, status: post.recruit!.status };
}

function mockCareDog(dogId: number | undefined) {
  const dog = dogStore.getState().dogs?.find((item) => item.id === dogId);
  return dog ? { id: dog.id, name: dog.name, breed: dog.breed, weightKg: dog.weightKg } : null;
}

async function mockRegionOrThrow() {
  const { region } = await regionService.getMyRegion();
  if (!region) throw new ApiError(400, 'REGION_REQUIRED', '동네를 먼저 설정해 주세요.');
  return region;
}

const mockCommunityService: CommunityService = {
  async getPosts({ scope, category, topic, keyword } = {}) {
    const region = scope && scope !== 'ALL' && scope !== 'COUNTRY' ? await mockRegionOrThrow() : null;
    // 서버 없이 실행할 때는 시 단위로만 거른다 (글에는 시만 있음)
    const inRegion = (post: MockPost) => !region || post.region?.city === region.city;
    return page(mockPosts.filter((post) => inRegion(post) && (scope !== 'COUNTRY' || post.nationwide) && (!category || post.category === category) && (!topic || post.topic === topic) && (!keyword || `${post.title}${post.content}`.includes(keyword))).map(toSummary));
  },
  getMyPosts: async () => page(mockPosts.filter((post) => post.mine).map(toSummary)),
  getPost: async (postId) => {
    const { comments, ...post } = findPost(postId);
    return post;
  },
  // 서버 없이 실행할 때는 기기 안의 사진 주소를 key 로 쓴다
  uploadImage: async (photo) => ({ key: photo.uri, url: photo.uri }),
  async createPost(input) {
    const region = await mockRegionOrThrow();
    const now = new Date().toISOString();
    const recruit = input.category === 'FREE' ? null : { meetAt: input.meetAt!, placeName: input.placeName ?? null, latitude: null, longitude: null, maxParticipants: input.maxParticipants!, participantCount: 0, careEndAt: input.careEndAt ?? null, careDog: mockCareDog(input.careDogId), status: 'OPEN' as const };
    const imageKeys = input.imageKeys ?? [];
    const post: MockPost = { id: mockId++, category: input.category, topic: input.category === 'FREE' ? input.topic ?? 'DAILY' : null, region: { city: region.city }, title: input.title, content: input.content, imageUrls: imageKeys, imageKeys, author: me(), likeCount: 0, commentCount: 0, likedByMe: false, mine: true, participating: false, hidden: false, nationwide: input.category === 'FREE' && input.nationwide === true, recruit, createdAt: now, updatedAt: now, comments: [] };
    mockPosts.unshift(post);
    return mockCommunityService.getPost(post.id);
  },
  async updatePost(postId, { meetAt, careEndAt, careDogId, placeName, maxParticipants, imageKeys, ...fields }) {
    const post = findPost(postId);
    Object.assign(post, fields, { updatedAt: new Date().toISOString() }, imageKeys && { imageKeys, imageUrls: imageKeys });
    if (post.recruit) {
      post.recruit = { ...post.recruit, meetAt: meetAt ?? post.recruit.meetAt, placeName: placeName ?? post.recruit.placeName, maxParticipants: maxParticipants ?? post.recruit.maxParticipants, careEndAt: careEndAt ?? post.recruit.careEndAt, careDog: careDogId === undefined ? post.recruit.careDog : mockCareDog(careDogId) };
    }
    return mockCommunityService.getPost(postId);
  },
  async deletePost(postId) {
    mockPosts.splice(mockPosts.indexOf(findPost(postId)), 1);
  },
  async like(postId) {
    const post = findPost(postId);
    if (!post.likedByMe) Object.assign(post, { likedByMe: true, likeCount: post.likeCount + 1 });
    return { postId, liked: true, likeCount: post.likeCount };
  },
  async unlike(postId) {
    const post = findPost(postId);
    if (post.likedByMe) Object.assign(post, { likedByMe: false, likeCount: post.likeCount - 1 });
    return { postId, liked: false, likeCount: post.likeCount };
  },
  async join(postId) {
    const post = findPost(postId);
    if (!post.participating) Object.assign(post, { participating: true, recruit: { ...post.recruit!, participantCount: post.recruit!.participantCount + 1 } });
    return participation(post);
  },
  async leave(postId) {
    const post = findPost(postId);
    if (post.participating) Object.assign(post, { participating: false, recruit: { ...post.recruit!, participantCount: post.recruit!.participantCount - 1 } });
    return participation(post);
  },
  getComments: async (postId) => [...findPost(postId).comments],
  async createComment(postId, content) {
    const post = findPost(postId);
    const now = new Date().toISOString();
    const comment: Comment = { id: mockId++, parentId: null, content, author: me(), deleted: false, hidden: false, createdAt: now, updatedAt: now, replies: [] };
    post.comments.push(comment);
    post.commentCount += 1;
    return comment;
  },
  async deleteComment(commentId) {
    for (const post of mockPosts) {
      const comment = post.comments.find((item) => item.id === commentId);
      if (comment) Object.assign(comment, { deleted: true, author: null, content: '삭제된 댓글입니다.' });
    }
  },
};

export const communityService: CommunityService = isMockAuth ? mockCommunityService : httpCommunityService;
