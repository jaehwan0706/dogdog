import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError } from '../api/client';
import { walkService } from '../api/walk/walkService';
import { authStore } from '../store/authStore';
import { walkDraft } from '../store/walkDraft';
import { walkTracking } from '../store/walkTracking';
import { restoreRoute } from '../utils/walkPoints';
import type { WalkDetail, WalkDog, WalkPoint } from '../types/walk';
import { createRouteFilter, routeMeters } from '../utils/geo';
import { walkParticipants } from '../utils/walkStats';
import type { Coordinate } from './useCurrentLocation';

// 이 간격마다 모아 둔 좌표를 서버에 보낸다. 앱이 꺼져도 그 전까지의 경로는 서버에 남는다
const FLUSH_INTERVAL_MS = 30_000;
// 아직 보내지 못한 좌표를 이 간격으로 기기에 적어 둔다
const DRAFT_INTERVAL_MS = 5_000;
// 서버가 한 번에 받는 최대 좌표 수 (WalkDtos.MAX_POINTS_PER_REQUEST)
const MAX_POINTS_PER_REQUEST = 500;

export type RecorderPhase = 'preparing' | 'countdown' | 'starting' | 'recording' | 'ending' | 'failed';
type StartupState = 'idle' | 'checking' | 'ready' | 'starting' | 'recording' | 'cancelled';

/**
 * 산책 1회 기록. enabled(위치 권한 허용)가 되면 진행 중인 산책을 확인하고,
 * 새 산책은 카운트다운이 끝나 start()를 호출할 때 서버에 생성한다.
 * 받은 위치를 경로에 쌓아 30초마다 서버로 보낸다. 거리·시간의 최종 값은 종료 시 서버가 계산한다.
 * 위치는 화면(location)과 화면을 꺼도 이어지는 기록(walkTracking) 두 곳에서 오며, 같은 측정값은 한 번만 쓴다.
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
  // 화면을 꺼도 기록이 이어지는지. 확인하는 중이면 null
  const [background, setBackground] = useState<boolean | null>(null);

  // 화면에 그릴 필요 없는 값은 ref 로 (바뀔 때마다 다시 그리지 않도록)
  const pending = useRef<WalkPoint[]>([]);
  const nextSeq = useRef(0);
  // 튀거나 겹친 위치를 거른다
  const filter = useRef(createRouteFilter(null));
  const lastFlushAt = useRef(0);
  const lastDraftAt = useRef(0);
  const flushing = useRef<Promise<void> | null>(null);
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
    // 앱이 꺼지기 전에 서버로 못 보낸 좌표가 기기에 있으면 이어 붙이고 다시 보낸다
    const userId = authStore.getSession()?.user.id;
    const { points, unsent } = restoreRoute(walk.points, userId === undefined ? [] : walkDraft.load(userId, walk.id));
    setRoute(points);
    setResumed(isResumed);
    const lastPoint = points.at(-1) ?? null;
    filter.current = createRouteFilter(lastPoint);
    nextSeq.current = (lastPoint?.seq ?? -1) + 1;
    pending.current = unsent;
    lastFlushAt.current = Date.now();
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
      walkDraft.clear();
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

  // 보내지 못한 좌표를 기기에 적어 둔다 (좌표마다 쓰지 않도록 몇 초에 한 번, 화면을 벗어날 때는 바로)
  const saveDraft = useCallback((force = false) => {
    const userId = authStore.getSession()?.user.id;
    if (!walkId || userId === undefined || (!force && Date.now() - lastDraftAt.current < DRAFT_INTERVAL_MS)) return;
    lastDraftAt.current = Date.now();
    walkDraft.save(userId, walkId, pending.current);
  }, [walkId]);

  // 새 위치를 경로에 추가
  const accept = useCallback((location: Coordinate) => {
    if (!filter.current.accept(location)) return;
    const point: WalkPoint = {
      seq: nextSeq.current++,
      latitude: location.latitude,
      longitude: location.longitude,
      recordedAtMs: Math.round(location.timestamp),
    };
    pending.current.push(point);
    setRoute((current) => [...current, point]);
    saveDraft();
  }, [saveDraft]);

  useEffect(() => {
    if (phase === 'recording' && location) accept(location);
  }, [phase, location, accept]);

  // 모아 둔 좌표 전송. 실패하면 남겨 두고 다음에 다시 보낸다 (서버가 seq 로 중복을 걸러줌)
  const flush = useCallback((keepLast = 0): Promise<void> => {
    if (flushing.current) return flushing.current;
    if (!walkId) return Promise.resolve();
    const send = async () => {
      while (pending.current.length > keepLast) {
        const batch = pending.current.slice(0, Math.min(MAX_POINTS_PER_REQUEST, pending.current.length - keepLast));
        await walkService.addPoints(walkId, batch);
        // 성공했으면 서버가 받았거나(또는 좌표 상한이라 버렸거나) 둘 중 하나라 다시 보낼 필요가 없다
        const sentSeq = batch[batch.length - 1].seq;
        pending.current = pending.current.filter((point) => point.seq > sentSeq);
        saveDraft(true);
      }
    };
    flushing.current = send().finally(() => { flushing.current = null; });
    return flushing.current;
  }, [walkId, saveDraft]);

  // 화면이 꺼지면 타이머가 멈출 수 있어, 위치를 받을 때도 시간이 됐는지 보고 보낸다
  const flushIfDue = useCallback(() => {
    if (Date.now() - lastFlushAt.current < FLUSH_INTERVAL_MS) return;
    lastFlushAt.current = Date.now();
    flush().catch(() => {});
  }, [flush]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(flushIfDue, 5_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
      else saveDraft(true);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [phase, flushIfDue, saveDraft]);

  // 산책하는 동안에만 화면을 꺼도 위치를 받는다. 종료·취소·로그아웃으로 화면을 벗어나면 멈춘다
  const tracking = walkId !== null && enabled && (phase === 'recording' || phase === 'ending');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => {
    if (!tracking) return;
    let active = true;
    walkTracking.start((locations) => {
      if (!active || phaseRef.current !== 'recording') return;
      locations.forEach(accept);
      flushIfDue();
    }).then((started) => {
      if (active) setBackground(started);
    });
    return () => {
      active = false;
      walkTracking.stop();
    };
  }, [tracking, accept, flushIfDue]);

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
      // 보내는 중이던 묶음이 있으면 끝나길 기다린 뒤 남은 좌표를 센다
      await flushing.current?.catch(() => {});
      await flush(MAX_POINTS_PER_REQUEST);
      const finished = await walkService.end(walkId, pending.current).catch((e) => {
        // 종료 응답만 못 받고 서버에는 저장된 경우: 다시 눌렀을 때 저장된 산책을 보여준다
        if (e instanceof ApiError && e.code === 'WALK_ALREADY_FINISHED') return walkService.getDetail(walkId);
        throw e;
      });
      pending.current = [];
      walkDraft.clear();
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
      await walkService.remove(walkId).catch((e) => {
        // 앞선 요청에서 이미 지워졌으면 끝난 것으로 본다
        if (!(e instanceof ApiError && e.code === 'WALK_NOT_FOUND')) throw e;
      });
      pending.current = [];
      walkDraft.clear();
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
    background,
    distanceMeters: liveDistance,
    elapsedSeconds: startedAt ? Math.max(0, (now - startedAt) / 1000) : 0,
    start,
    cancelStart,
    retry: prepare,
    end,
    cancel,
  };
}
