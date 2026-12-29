import type { Coordinate } from '../hooks/useCurrentLocation';

// 브라우저는 화면이 꺼지면 위치를 주지 않는다. 화면이 켜져 있을 때만 기록한다
export const walkTracking = {
  start: async (_onLocations: (locations: Coordinate[]) => void) => false,
  stop: async () => {},
};
