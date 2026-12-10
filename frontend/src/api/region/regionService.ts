import { apiRequest } from '../client';
import { isMockAuth } from '../auth/authService';
import type { Region } from '../../types/community';

// 내 동네 (커뮤니티). 현재 위치 좌표를 보내면 서버가 행정동을 찾아 저장한다 (좌표는 저장하지 않음)
export type MyRegion = { region: Region | null; updatedAt: string | null };

export type RegionService = {
  getMyRegion: () => Promise<MyRegion>;
  setMyRegion: (latitude: number, longitude: number) => Promise<MyRegion>;
};

const PATH = '/users/me/region';

const httpRegionService: RegionService = {
  getMyRegion: () => apiRequest<MyRegion>(PATH),
  setMyRegion: (latitude, longitude) => apiRequest<MyRegion>(PATH, { method: 'PUT', body: { latitude, longitude } }),
};

// 서버 없이 실행할 때: 좌표와 상관없이 예시 동네
let mockRegion: MyRegion = { region: null, updatedAt: null };

// 위치 동의 철회 시 운영 API와 동일하게 예시 동네도 지운다.
export function clearMockRegion() {
  mockRegion = { region: null, updatedAt: null };
}

const mockRegionService: RegionService = {
  getMyRegion: async () => mockRegion,
  async setMyRegion() {
    mockRegion = {
      region: { code: '9900100001', sido: '서울특별시', sigungu: '성동구', city: '성동구', dong: '성수동' },
      updatedAt: new Date().toISOString(),
    };
    return mockRegion;
  },
};

export const regionService: RegionService = isMockAuth ? mockRegionService : httpRegionService;
