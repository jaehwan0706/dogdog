import { apiRequest } from '../client';
import { isMockAuth } from '../auth/authService';
import { clearMockRegion } from '../region/regionService';

// 위치정보 이용 동의 (계정별, 서버 저장)
export type LocationConsent = { agreed: boolean; termsVersion: string | null; decidedAt: string | null };

const PATH = '/users/me/location-consent';
const NONE: LocationConsent = { agreed: false, termsVersion: null, decidedAt: null };
let mockConsent = NONE;

export const locationConsentService = {
  get: (): Promise<LocationConsent> => (isMockAuth ? Promise.resolve(mockConsent) : apiRequest<LocationConsent>(PATH)),
  async agree(termsVersion: string): Promise<LocationConsent> {
    if (isMockAuth) return (mockConsent = { agreed: true, termsVersion, decidedAt: new Date().toISOString() });
    return apiRequest<LocationConsent>(PATH, { method: 'POST', body: { termsVersion } });
  },
  async withdraw(): Promise<void> {
    if (isMockAuth) {
      mockConsent = NONE;
      clearMockRegion();
    } else await apiRequest<void>(PATH, { method: 'DELETE' });
  },
};
