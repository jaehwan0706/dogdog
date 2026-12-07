import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { walkService } from '../api/walk/walkService';
import type { WalkDetail, WalkDog, WalkPoint } from '../types/walk';
import { distanceMeters, routeMeters } from '../utils/geo';
import { walkParticipants } from '../utils/walkStats';
import type { Coordinate } from './useCurrentLocation';

// 이 간격마다 모아 둔 좌표를 서버에 보낸다. 앱이 꺼져도 그 전까지의 경로는 서버에 남는다
const FLUSH_INTERVAL_MS = 30_000;
// 서버가 한 번에 받는 최대 좌표 수 (WalkDtos.MAX_POINTS_PER_REQUEST)
const MAX_POINTS_PER_REQUEST = 500;
// 오차가 이보다 큰 위치는 경로가 튀므로 버린다 (실내·건물 사이 등)
const MAX_ACCURACY_METERS = 30;
// 직전 위치에서 이만큼, 그리고 이번 위치의 오차 반경 이상 떨어져야 실제 이동으로 본다.
// GPS 는 가만히 있어도 오차 반경 안에서 계속 흔들리므로, 이보다 작은 이동을 더하면 거리가 부풀려진다
const MIN_STEP_METERS = 5;
// 직전 위치에서 이보다 빠르게 이동한 것으로 나오면 GPS 튐으로 보고 버린다 (뛰는 속도 ≈ 3~4 m/s)
const MAX_SPEED_METERS_PER_SECOND = 6;

export type RecorderPhase = 'preparing' | 'countdown' | 'starting' | 'recording' | 'ending' | 'failed';
type StartupState = 'idle' | 'checking' | 'ready' | 'starting' | 'recording' | 'cancelled';

/**
 * 산책 1회 기록. enabled(위치 권한 허용)가 되면 진행 중인 산책을 확인하고,
 * 새 산책은 카운트다운이 끝나 start()를 호출할 때 서버에 생성한다.
 * 받은 위치를 경로에 쌓아 30초마다 서버로 보낸다. 거리·시간의 최종 값은 종료 시 서버가 계산한다.
 */
export function useWalkRecorder({ enabled, location, dogIds }: { enabled: boolean; location: Coordinate | null; dogIds: number[] }) {
  const [phase, setPhase] = useState<RecorderPhase>('preparing');
  const [error, setError] = useState<string | null>(null);
  const [walkId, setWalkId] = useState<number | null>(null);
  const [walkDogs, setWalkDogs] = useState<WalkDog[] | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [resumed, setResumed] = useState(false);
  const [route, setRoute] = useState<WalkPoint[]>([]);
  const [now, setNow] = useState(Date.now());

  // 화면에 그릴 필요 없는 값은 ref 로 (바뀔 때마다 다시 그리지 않도록)
  const pending = useRef<WalkPoint[]>([]);
  const nextSeq = useRef(0);
  const lastPoint = useRef<WalkPoint | null>(null);
  // 마지막으로 경로에 넣은 위치의 측정 시각 (이어받은 산책의 서버 좌표는 시각이 없어 null)
  const lastPointTime = useRef<number | null>(null);
  const flushing = useRef(false);
  // 취소와 카운트다운 종료가 겹쳐도 서버에 중복 요청하지 않도록 동기적으로 상태를 확인한다.
  const startup = useRef<StartupState>('idle');
  const mounted = useRef(true);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const begin = useCallback((walk: WalkDetail, isResumed: boolean) => {
    startup.current = 'recording';
    setWalkId(walk.id);
    setWalkDogs(walkParticipants(walk));
    // 서버 시각은 시간대 없는 현지 시각이라 Date.parse 가 기기 현지 시각으로 해석한다
    setStartedAt(Date.parse(walk.startedAt));
    setNow(Date.now());
    setRoute(walk.points);
    setResumed(isResumed);
    lastPoint.current = walk.points.at(-1) ?? null;
    lastPointTime.current = null;
    nextSeq.current = (walk.points.at(-1)?.seq ?? -1) + 1;
    pending.current = [];
    setPhase('recording');
  }, []);

  const prepare = useCallback(async () => {
    if (!enabledRef.current || !mounted.current || !['idle', 'ready'].includes(startup.current)) return;
    startup.current = 'checking';
    setPhase('preparing');
    setError(null);
    try {
      // 앱이 꺼졌다 켜졌으면 진행 중인 산책을 이어서 기록한다
      const current = await walkService.getCurrent();
      if (!mounted.current || startup.current !== 'checking') return;
      if (!enabledRef.current) {
        startup.current = 'idle';
        return;
      }
      if (current) {
        begin(current, true);
        return;
      }
      startup.current = 'ready';
      setPhase('countdown');
    } catch (e) {
      if (!mounted.current || startup.current !== 'checking') return;
      startup.current = 'idle';
      if (!enabledRef.current) return;
      setError(e instanceof Error ? e.message : '산책을 확인하지 못했어요.');
      setPhase('failed');
    }
  }, [begin]);

  const start = useCallback(async () => {
    if (!enabledRef.current || !mounted.current || startup.current !== 'ready') return;
    startup.current = 'starting';
    setPhase('starting');
    setError(null);
    try {
      const started = await walkService.start(dogIds);
      if (mounted.current) begin({ ...started, points: [] }, false);
    } catch (e) {
      if (!mounted.current) return;
      // 다른 기기 등에서 그 사이에 시작했으면 그 산책을 이어받는다
      if (e instanceof ApiError && e.code === 'WALK_ALREADY_IN_PROGRESS') {
        const current = await walkService.getCurrent().catch(() => null);
        if (current && mounted.current) {
          begin(current, true);
          return;
        }
      }
      if (!mounted.current) return;
      startup.current = 'idle';
      setError(e instanceof Error ? e.message : '산책을 시작하지 못했어요.');
      setPhase('failed');
    }
  }, [begin, dogIds]);

  // 서버에 시작 요청을 보내기 전에는 새 기록을 만들지 않고 나갈 수 있다.
  const cancelStart = useCallback(() => {
    if (startup.current === 'starting' || startup.current === 'recording') return false;
    startup.current = 'cancelled';
    return true;
  }, []);

  useEffect(() => {
    if (enabled) prepare();
  }, [enabled, prepare]);

  // 새 위치를 경로에 추가
  useEffect(() => {
    if (phase !== 'recording' || !location) return;
    if (location.accuracy !== null && location.accuracy > MAX_ACCURACY_METERS) return;
    if (lastPoint.current) {
      const step = distanceMeters(lastPoint.current, location);
      if (step < Math.max(MIN_STEP_METERS, location.accuracy ?? 0)) return;
      if (lastPointTime.current !== null) {
        const seconds = (location.timestamp - lastPointTime.current) / 1000;
        if (seconds > 0 && step / seconds > MAX_SPEED_METERS_PER_SECOND) return;
      }
    }
    const point: WalkPoint = {
      seq: nextSeq.current++,
      latitude: location.latitude,
      longitude: location.longitude,
      recordedAtMs: Math.round(location.timestamp),
    };
    lastPoint.current = point;
    lastPointTime.current = location.timestamp;
    pending.current.push(point);
    setRoute((current) => [...current, point]);
  }, [phase, location]);

  // 모아 둔 좌표 전송. 실패하면 남겨 두고 다음에 다시 보낸다 (서버가 seq 로 중복을 걸러줌)
  const flush = useCallback(async (keepLast = 0) => {
    if (!walkId || flushing.current) return;
    flushing.current = true;
    try {
      while (pending.current.length > keepLast) {
        const batch = pending.current.slice(0, Math.min(MAX_POINTS_PER_REQUEST, pending.current.length - keepLast));
        await walkService.addPoints(walkId, batch);
        // 성공했으면 서버가 받았거나(또는 좌표 상한이라 버렸거나) 둘 중 하나라 다시 보낼 필요가 없다
        const sentSeq = batch[batch.length - 1].seq;
        pending.current = pending.current.filter((point) => point.seq > sentSeq);
      }
    } finally {
      flushing.current = false;
    }
  }, [walkId]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => {
      flush().catch(() => {});
    }, FLUSH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [phase, flush]);

  // 경과 시간 표시용 1초 타이머
  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // 종료: 500개를 넘는 남은 좌표는 먼저 보내고, 마지막 묶음은 종료 요청에 함께 싣는다
  const end = useCallback(async (): Promise<WalkDetail | null> => {
    if (!walkId) return null;
    setPhase('ending');
    try {
      await flush(MAX_POINTS_PER_REQUEST);
      const finished = await walkService.end(walkId, pending.current);
      pending.current = [];
      return finished;
    } catch (e) {
      setPhase('recording');
      throw e;
    }
  }, [walkId, flush]);

  const cancel = useCallback(async () => {
    if (!walkId) return;
    setPhase('ending');
    try {
      await walkService.remove(walkId);
    } catch (e) {
      setPhase('recording');
      throw e;
    }
  }, [walkId]);

  // 화면 표시용 거리 (저장되는 값은 종료 시 서버가 계산)
  const liveDistance = useMemo(() => routeMeters(route), [route]);

  return {
    phase,
    error,
    walkId,
    walkDogs,
    resumed,
    route,
    distanceMeters: liveDistance,
    elapsedSeconds: startedAt ? Math.max(0, (now - startedAt) / 1000) : 0,
    start,
    cancelStart,
    retry: prepare,
    end,
    cancel,
  };
}
