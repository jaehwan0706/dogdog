import { apiRequest } from '../client';
import { isMockAuth } from '../auth/authService';
import type { Region, RegionOptions } from '../../types/community';

// 내 동네 (커뮤니티). 현재 위치 좌표를 보내면 서버가 행정동을 찾아 저장한다 (좌표는 저장하지 않음, verified=true).
// 목록에서 고른 행정동 코드로도 설정할 수 있다 (verified=false)
// radiusKm: 내 동네 글과 함께 볼 다른 동네까지의 범위(당근마켓의 동네 범위와 같은 개념)
export type MyRegion = { region: Region | null; verified: boolean | null; radiusKm: number | null; updatedAt: string | null };

export type RegionService = {
  getMyRegion: () => Promise<MyRegion>;
  setMyRegion: (latitude: number, longitude: number) => Promise<MyRegion>;
  setMyRegionByCode: (code: string) => Promise<MyRegion>;
  setRadius: (radiusKm: number) => Promise<MyRegion>;
  // 인자가 없으면 시/도, sido 만 있으면 시/군/구, 둘 다 있으면 행정동
  getRegionOptions: (sido?: string, sigungu?: string) => Promise<RegionOptions>;
};

const PATH = '/users/me/region';

const httpRegionService: RegionService = {
  getMyRegion: () => apiRequest<MyRegion>(PATH),
  setMyRegion: (latitude, longitude) => apiRequest<MyRegion>(PATH, { method: 'PUT', body: { latitude, longitude } }),
  setMyRegionByCode: (code) => apiRequest<MyRegion>(PATH, { method: 'PUT', body: { code } }),
  setRadius: (radiusKm) => apiRequest<MyRegion>(`${PATH}/radius`, { method: 'PATCH', body: { radiusKm } }),
  getRegionOptions: (sido, sigungu) => {
    const query = new URLSearchParams();
    if (sido) query.set('sido', sido);
    if (sido && sigungu) query.set('sigungu', sigungu);
    const qs = query.toString();
    return apiRequest<RegionOptions>(qs ? `/regions?${qs}` : '/regions');
  },
};

// 서버 없이 실행할 때: 좌표와 상관없이 예시 동네
let mockRegion: MyRegion = { region: null, verified: null, radiusKm: null, updatedAt: null };

const MOCK_DONGS: Region[] = [
  { code: '9900100001', sido: '서울특별시', sigungu: '성동구', city: '성동구', dong: '성수동' },
  { code: '9900100002', sido: '서울특별시', sigungu: '성동구', city: '성동구', dong: '왕십리동' },
  { code: '9913100001', sido: '충청남도', sigungu: '천안시 동남구', city: '천안시', dong: '신안동' },
  { code: '9913300001', sido: '충청남도', sigungu: '천안시 서북구', city: '천안시', dong: '성정동' },
];
const unique = (items: { code: string; name: string }[]) => items.filter((item, i) => items.findIndex(o => o.name === item.name) === i);

// 위치 동의 철회 시 운영 API와 동일하게 예시 동네도 지운다.
export function clearMockRegion() {
  mockRegion = { region: null, verified: null, radiusKm: null, updatedAt: null };
}

const mockRegionService: RegionService = {
  getMyRegion: async () => mockRegion,
  async setMyRegion() {
    mockRegion = {
      region: MOCK_DONGS[0],
      verified: true,
      radiusKm: mockRegion.radiusKm ?? 5,
      updatedAt: new Date().toISOString(),
    };
    return mockRegion;
  },
  async setMyRegionByCode(code) {
    const region = MOCK_DONGS.find(d => d.code === code);
    if (!region) throw new Error('선택한 동네를 찾지 못했어요. 다시 선택해 주세요.');
    mockRegion = { region, verified: false, radiusKm: mockRegion.radiusKm ?? 5, updatedAt: new Date().toISOString() };
    return mockRegion;
  },
  async setRadius(radiusKm) {
    mockRegion = { ...mockRegion, radiusKm, updatedAt: new Date().toISOString() };
    return mockRegion;
  },
  async getRegionOptions(sido, sigungu) {
    if (!sido) return { level: 'SIDO', items: unique(MOCK_DONGS.map(d => ({ code: d.code.slice(0, 2), name: d.sido }))) };
    const inSido = MOCK_DONGS.filter(d => d.sido === sido);
    if (!sigungu) return { level: 'SIGUNGU', items: unique(inSido.map(d => ({ code: d.code.slice(0, 5), name: d.sigungu }))) };
    return { level: 'DONG', items: inSido.filter(d => d.sigungu === sigungu).map(d => ({ code: d.code, name: d.dong })) };
  },
};

export const regionService: RegionService = isMockAuth ? mockRegionService : httpRegionService;
