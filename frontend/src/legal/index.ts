import { Platform } from 'react-native';
import { locationConsent, locationTerms } from './locationTerms';
import { accountDeletion } from './accountDeletion';
import { privacyPolicy } from './privacyPolicy';
import { termsOfService } from './terms';
import type { LegalDocument } from './types';

// 문서 id = 웹 주소 경로. https://dogdog-frontend.vercel.app/privacy 처럼 로그인 없이 열린다.
export type LegalDocId = 'terms' | 'privacy' | 'account-deletion' | 'location-terms' | 'location-consent';

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = {
  terms: termsOfService,
  privacy: privacyPolicy,
  'account-deletion': accountDeletion,
  'location-terms': locationTerms,
  'location-consent': locationConsent,
};

// 스토어·구글 OAuth 등록 화면에 넣는 공개 주소 (웹 배포 주소 기준)
export const WEB_BASE_URL = 'https://dogdog-frontend.vercel.app';
export const legalDocUrl = (id: LegalDocId) => `${WEB_BASE_URL}/${id}`;

// 웹에서 /privacy, /account-deletion 으로 들어왔으면 그 문서 id (앱에서는 항상 null)
export function legalDocFromWebPath(): LegalDocId | null {
  if (Platform.OS !== 'web') return null;
  const path = window.location.pathname.replace(/\/+$/, '').slice(1);
  return path in LEGAL_DOCUMENTS ? (path as LegalDocId) : null;
}
