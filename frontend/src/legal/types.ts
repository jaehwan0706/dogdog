// 약관·안내 문서를 앱 화면과 웹(/privacy 등)에서 같은 모양으로 보여주기 위한 간단한 문서 형식.
// 글 안의 **굵게** 는 굵은 글씨로 표시된다.
export type LegalBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  // 좁은 화면에서도 읽기 쉽도록 표의 한 줄을 카드 하나로 보여준다 (첫 칸이 카드 제목)
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'note'; text: string };

export type LegalDocument = {
  title: string;
  // 시행일·최종 수정일 등 제목 아래 한 줄
  meta?: string;
  blocks: LegalBlock[];
};
