// 백엔드 PostDtos 와 맞춘 타입

export type PostCategory = 'FREE' | 'WALK_MATE' | 'CARE_SHARE';
export type RecruitStatus = 'OPEN' | 'CLOSED';
// 자유게시판(FREE) 말머리. 다른 카테고리 글은 null
export type PostTopic = 'DAILY' | 'QUESTION' | 'INFO' | 'BRAG';

// 행정동 단위 동네 (백엔드 RegionDtos.RegionResponse)
// city: 커뮤니티 목록 단위. 일반구가 있는 시는 시 전체(천안시 동남구 → 천안시), 그 밖에는 시군구(아산시, 성동구)
export type Region = { code: string; sido: string; sigungu: string; city: string; dong: string };

// 게시글에 붙는 동네: 작성자가 특정되지 않도록 시 단위만 내려온다
export type PostRegion = { city: string };

// 동네 직접 선택 목록 (GET /regions). code: 시/도 2자리, 시/군/구 5자리, 행정동 10자리
export type RegionLevel = 'SIDO' | 'SIGUNGU' | 'DONG';
export type RegionOption = { code: string; name: string };
export type RegionOptions = { level: RegionLevel; items: RegionOption[] };

// 목록 범위: 내 동네 범위 반경(NEARBY, 앱 기본, 당근마켓처럼 반경 안의 다른 동네 글도 포함) /
// 내 시 전체(CITY, 예전 버전과의 호환용) / 내 행정동만(DONG, 서버만 지원)
// COUNTRY: 지역 상관없이 전체 글 (로그인한 회원)
// ALL: COUNTRY 와 같음 (관리자만, 예전 버전 호환용)
export type RegionScope = 'NEARBY' | 'CITY' | 'DONG' | 'COUNTRY' | 'ALL';

export const MIN_REGION_RADIUS_KM = 1;
export const MAX_REGION_RADIUS_KM = 20;
export const REGION_RADIUS_PRESETS_KM = [1, 3, 5, 10, 20] as const;

export type Author = { id: number; nickname: string; profileImageUrl: string | null };

export type RecruitInfo = {
  meetAt: string;
  placeName: string | null;
  placeHidden: boolean; // 다른 지역 모집 글이라 장소를 가림 (참여를 신청하면 보임)
  latitude: number | null;
  longitude: number | null;
  maxParticipants: number;
  participantCount: number;
  status: RecruitStatus;
  // 케어 품앗이만. 이 항목 이전의 글은 없음(null)
  careEndAt?: string | null;
  careDog?: CareDog | null;
};

// 맡길 반려견 (반려견을 지우면 null)
export type CareDog = { id: number; name: string; breed: string | null; weightKg: number | null };

export type PostSummary = {
  id: number;
  category: PostCategory;
  topic: PostTopic | null;
  region: PostRegion | null; // 동네 기능 이전의 글은 null
  nearby: boolean; // 내 동네와 가까운 글인지
  title: string;
  contentPreview: string;
  thumbnailUrl: string | null;
  author: Author;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  hidden: boolean; // 관리자 숨김 (작성자 본인에게만 보임)
  recruit: RecruitInfo | null;
  createdAt: string;
};

export type PostDetail = {
  id: number;
  category: PostCategory;
  topic: PostTopic | null;
  region: PostRegion | null;
  nearby: boolean;
  title: string;
  content: string;
  imageUrls: string[]; // 1시간 동안 유효한 서명 주소
  imageKeys: string[]; // 수정할 때 그대로 돌려보내는 사진 key (imageUrls 와 같은 순서)
  author: Author;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  mine: boolean;
  participating: boolean;
  hidden: boolean;
  recruit: RecruitInfo | null;
  createdAt: string;
  updatedAt: string;
};

export type PostCreateInput = {
  category: PostCategory;
  topic?: PostTopic; // FREE 만. 생략하면 DAILY
  title: string;
  content: string;
  imageKeys?: string[]; // uploadImage 로 받은 key (최대 10장, 순서대로 보여줌)
  // WALK_MATE / CARE_SHARE 는 meetAt, maxParticipants 필수
  meetAt?: string; // YYYY-MM-DDTHH:mm:ss
  placeName?: string;
  maxParticipants?: number;
  careEndAt?: string; // CARE_SHARE: 돌봄이 끝나는 시간 (시작은 meetAt)
  careDogId?: number; // CARE_SHARE: 맡길 내 반려견
  liabilityAgreed?: boolean; // CARE_SHARE 는 면책 동의 필수
};

// 수정은 PATCH 라 보내지 않은 값은 그대로 유지된다 (카테고리는 변경 불가)
export type PostUpdateInput = Partial<Omit<PostCreateInput, 'category' | 'liabilityAgreed'>>;

export type Comment = {
  id: number;
  parentId: number | null;
  content: string;
  author: Author | null; // 삭제된 댓글은 null
  deleted: boolean;
  hidden: boolean; // 관리자 숨김: content 가 안내 문구로 바뀌고 author 는 null
  createdAt: string;
  updatedAt: string;
  replies: Comment[];
};

// 게시글 사진 업로드 결과
export type UploadedPostImage = { key: string; url: string };

export type LikeResult = { postId: number; liked: boolean; likeCount: number };

export type ParticipationResult = {
  postId: number;
  participating: boolean;
  participantCount: number;
  maxParticipants: number;
  status: RecruitStatus;
};
