type LatLng = { latitude: number; longitude: number };

const EARTH_RADIUS_METERS = 6_371_000;
const toRadians = (degree: number) => (degree * Math.PI) / 180;

// 두 좌표 사이 거리(m). 서버(walk/service/Distance.java)와 같은 하버사인 공식
export function distanceMeters(a: LatLng, b: LatLng) {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

type RoutePoint = LatLng & { recordedAtMs?: number | null };

// 기록이 끊긴 구간: 직전 좌표에서 60초 넘게 지나고 50m 넘게 떨어져 있으면 그 사이 어디로 갔는지 알 수 없다.
// 서버(walk/service/Distance.java)와 같은 기준이어야 산책 중 거리와 저장된 거리가 같다
const GAP_MILLIS = 60_000;
const GAP_METERS = 50;

export function isRouteGap(a: RoutePoint, b: RoutePoint) {
  return a.recordedAtMs != null && b.recordedAtMs != null
    && b.recordedAtMs - a.recordedAtMs > GAP_MILLIS && distanceMeters(a, b) > GAP_METERS;
}

// 경로 길이(m). 끊긴 구간의 직선거리는 더하지 않는다
export function routeMeters(route: RoutePoint[]) {
  let total = 0;
  for (let i = 1; i < route.length; i += 1) {
    if (!isRouteGap(route[i - 1], route[i])) total += distanceMeters(route[i - 1], route[i]);
  }
  return total;
}

// 공유 이미지에 그릴 경로. 집 위치가 드러나지 않도록 출발·도착 지점에서 hideMeters 안의 좌표를 모두 빼고,
// 빠진 곳과 기록이 끊긴 곳에서 선을 나눈다 (산책 도중 집 앞을 다시 지나간 구간도 빠진다)
export function shareableRoute<T extends RoutePoint>(route: T[], hideMeters = 200): T[][] {
  if (route.length < 2) return [];
  const start = route[0];
  const end = route[route.length - 1];
  const lines: T[][] = [];
  let line: T[] = [];
  let previous: T | null = null;
  for (const point of route) {
    const hidden = distanceMeters(start, point) < hideMeters || distanceMeters(end, point) < hideMeters;
    if (hidden || (previous && isRouteGap(previous, point))) {
      if (line.length > 1) lines.push(line);
      line = [];
    }
    if (!hidden) line.push(point);
    previous = point;
  }
  if (line.length > 1) lines.push(line);
  return lines;
}

// 1000m 미만은 m, 이상은 km 소수 둘째 자리 (예: 850m, 2.31km)
export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)}m` : `${(meters / 1000).toFixed(2)}km`;
}

// 산책 중 타이머 표시 (예: 05:07, 1:02:30)
export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// 기록 요약 표시 (예: 18분, 1시간 5분)
export function formatDuration(totalSeconds: number) {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes}분`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)}시간 ${rest}분` : `${Math.floor(minutes / 60)}시간`;
}

export type RouteSegment = { x: number; y: number; length: number; angle: number };

// 경로를 width×height 안에 비율 그대로 맞춰, 선분마다 가운데 위치·길이·기울기로 바꾼다 (SVG 없이 View 로 그리기 위해).
// 길이에 선 두께를 더해 꺾이는 곳이 끊겨 보이지 않게 한다
export function fitRoute(lines: LatLng[][], width: number, height: number, lineWidth: number): RouteSegment[] {
  const points = lines.flat();
  if (points.length < 2) return [];
  let [minLat, maxLat, minLng, maxLng] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { latitude, longitude } of points) {
    minLat = Math.min(minLat, latitude);
    maxLat = Math.max(maxLat, latitude);
    minLng = Math.min(minLng, longitude);
    maxLng = Math.max(maxLng, longitude);
  }
  // 경도 1도의 실제 길이는 위도에 따라 줄어든다
  const lngScale = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = (maxLng - minLng) * lngScale;
  const spanY = maxLat - minLat;
  if (spanX === 0 && spanY === 0) return [];
  const innerWidth = width - lineWidth;
  const innerHeight = height - lineWidth;
  const scale = Math.min(spanX > 0 ? innerWidth / spanX : Infinity, spanY > 0 ? innerHeight / spanY : Infinity);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const segments: RouteSegment[] = [];
  for (const line of lines) {
    const pixels = line.map(({ latitude, longitude }) => ({
      x: offsetX + (longitude - minLng) * lngScale * scale,
      y: offsetY + (maxLat - latitude) * scale,
    }));
    let from = pixels[0];
    pixels.slice(1).forEach((to, index) => {
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      // 2px 보다 가까운 좌표는 건너뛰어 그릴 View 수를 줄인다 (선의 마지막 좌표는 남긴다)
      if (distance === 0 || (distance < 2 && index < pixels.length - 2)) return;
      segments.push({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, length: distance + lineWidth, angle: Math.atan2(to.y - from.y, to.x - from.x) });
      from = to;
    });
  }
  return segments;
}
