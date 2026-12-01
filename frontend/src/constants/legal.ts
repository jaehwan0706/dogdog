// 누구나 로그인 없이 볼 수 있는 공개 문서 (노션 게시 페이지). 스토어 등록정보에도 같은 주소를 쓴다.
// App Store 심사 기준 5.1.1, Google Play 사용자 데이터 정책: 앱 안에서도 개인정보처리방침을 열 수 있어야 한다.
export const LEGAL_LINKS = {
  privacyPolicy: 'https://app.notion.com/p/421d0f5b57ae80a28fe4f329ed1b953b',
  accountDeletion: 'https://app.notion.com/p/425d0f5b57ae80bfa0ddf02db39bd4a7',
} as const;

// 케어 품앗이 면책 안내 (글쓰기·참여 신청 전에 동의받음). 최종 문구는 팀이 검토.
export const CARE_SHARE_LIABILITY_TEXT =
  '케어 품앗이는 보호자끼리 반려견 돌봄을 서로 돕는 모임이에요. 댕산책은 만남과 돌봄 과정에 참여하지 않으며, ' +
  '돌봄 중 생기는 반려견의 부상·질병·분실, 물건 파손, 다른 사람이나 동물에게 준 피해 등에 대해 책임지지 않아요. ' +
  '반려견의 건강 상태·성격·주의사항을 미리 충분히 공유하고, 문제가 생기면 당사자끼리 해결해 주세요.';
