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

type Fix = { latitude: number; longitude: number; accuracy: number | null; timestamp: number };
type LastPoint = { latitude: number; longitude: number; recordedAtMs?: number | null };

// 오차가 이보다 큰 위치는 경로가 튀므로 버린다 (실내·건물 사이 등)
const MAX_ACCURACY_METERS = 30;
// 직전 위치에서 이만큼, 그리고 이번 위치의 오차 반경 이상 떨어져야 실제 이동으로 본다.
// GPS 는 가만히 있어도 오차 반경 안에서 계속 흔들리므로, 이보다 작은 이동을 더하면 거리가 부풀려진다
const MIN_STEP_METERS = 5;
// 직전 위치에서 이보다 빠르게 이동한 것으로 나오면 GPS 튐으로 보고 버린다
const MAX_SPEED = 6;
// 걷는 속도(약 6.8km/h)를 넘으면 바로 믿지 않고, 계속 앞으로 나아가는지 확인한다 (뛰는 중인지, 위치가 튄 것인지)
const WALK_SPEED = 1.9;
const MIN_ADVANCE_SPEED = 1;
const FAST_CONFIRMATIONS = 2;

/**
 * 받은 위치 중 경로에 넣을 것만 고른다. accept 가 true 를 돌려준 위치가 다음 비교 기준이 된다.
 * 빠른 이동을 보류해도 다음에 받아들인 위치와 바로 이어지므로, 실제로 뛴 거리는 빠지지 않는다.
 */
export function createRouteFilter(start: LastPoint | null) {
  let last = start;
  let lastTime = start?.recordedAtMs ?? null;
  // 두 곳에서 온 같은 위치나 늦게 도착한 위치를 거른다
  let seenAt = lastTime ?? 0;
  // 직전에 확인한 위치가 기준점에서 얼마나 떨어져 있었는지
  let previous: { step: number; time: number } | null = null;
  let confirmations = 0;

  return {
    accept(fix: Fix): boolean {
      if (fix.timestamp <= seenAt) return false;
      seenAt = fix.timestamp;
      if (fix.accuracy !== null && fix.accuracy > MAX_ACCURACY_METERS) return false;
      if (last) {
        const step = distanceMeters(last, fix);
        const seconds = lastTime === null ? 0 : (fix.timestamp - lastTime) / 1000;
        const speed = seconds > 0 ? step / seconds : 0;
        if (speed > MAX_SPEED) return false;
        if (speed > WALK_SPEED) {
          const advancing = previous !== null
            && step - previous.step >= ((fix.timestamp - previous.time) / 1000) * MIN_ADVANCE_SPEED;
          // 이미 뛰고 있었으면 한 번 흔들린 것으로 다시 처음부터 확인하지 않는다
          confirmations = advancing ? Math.min(confirmations + 1, FAST_CONFIRMATIONS + 1) : Math.max(confirmations - 1, 0);
          previous = { step, time: fix.timestamp };
          if (confirmations < FAST_CONFIRMATIONS) return false;
        } else {
          confirmations = 0;
          previous = null;
        }
        if (step < Math.max(MIN_STEP_METERS, fix.accuracy ?? 0)) return false;
      }
      last = fix;
      lastTime = fix.timestamp;
      previous = { step: 0, time: fix.timestamp };
      return true;
    },
  };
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
