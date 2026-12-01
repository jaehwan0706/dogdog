import { Screen } from '../../components/Screen';
import { LegalDocumentView } from '../../components/legal/LegalDocumentView';
import { LEGAL_DOCUMENTS, type LegalDocId } from '../../legal';

// 개인정보처리방침·계정 삭제 안내를 앱 화면으로 보여준다. 설정, 로그인 화면, 웹 주소(/privacy 등)에서 연다.
export function LegalDocumentScreen({ doc, onBack }: { doc: LegalDocId; onBack?: () => void }) {
  const document = LEGAL_DOCUMENTS[doc];
  return (
    <Screen title={document.title} onBack={onBack}>
      <LegalDocumentView document={document} />
    </Screen>
  );
}
