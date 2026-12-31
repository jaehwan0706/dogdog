// 웹 브라우저 탭에 보이는 화면 이름. 탭 화면(홈·지도 등)은 이미 한글이라 그대로 쓴다
const SCREEN_TITLES: Record<string, string> = {
  Tabs: '홈',
  Walk: '산책 중',
  WalkResult: '산책 결과',
  WalkHistory: '산책 기록',
  PhotoPins: '사진 핀',
  FavoriteFacilities: '즐겨찾는 장소',
  WalkTime: '추천 산책 시간',
  Course: '추천 코스',
  CourseMap: '코스 지도',
  CommunityHome: '커뮤니티',
  PostDetail: '게시글',
  PostWrite: '글쓰기',
  Report: '신고하기',
  RegionPicker: '동네 설정',
  NoticeList: '공지사항',
  NoticeDetail: '공지사항',
  NoticeWrite: '공지 쓰기',
  MarketHome: '마켓',
  SettingsHome: '설정',
  ProfileHome: '프로필',
  DogEdit: '반려견 정보',
  DogHealth: '건강 기록',
  MyPosts: '내가 쓴 글',
  BlockedUsers: '차단한 사용자',
  NicknameEdit: '닉네임 변경',
  LocationSettings: '위치정보 설정',
  WalkReminder: '산책 알림',
  LegalDocument: '약관 및 정책',
  AdminHome: '운영 관리',
  AdminInsights: '사용 현황',
  AdminReports: '신고 관리',
  AdminUsers: '회원 관리',
  AdminProducts: '상품 관리',
  AdminProductEdit: '상품 편집',
  AdminOrders: '주문 관리',
};

// 목록에 없는 영문 화면 이름은 그대로 보이지 않게 서비스 이름만 쓴다
export function documentTitle(routeName: string | undefined) {
  const title = routeName && (SCREEN_TITLES[routeName] ?? (/[가-힣]/.test(routeName) ? routeName : null));
  return title ? `${title} · 댕산책` : '댕산책';
}
