import { useSyncExternalStore } from 'react';
import { locationConsentService } from '../api/location/locationConsentService';
import { LOCATION_TERMS_VERSION } from '../legal/locationTerms';
import { notify } from '../utils/dialog';
import { onAccountReset } from './accountState';
import { lastLocationStorage } from './lastLocationStorage';
import { walkDraft } from './walkDraft';
import { walkTracking } from './walkTracking';

// 지금 로그인한 계정의 위치정보 동의 상태. 기기 권한과 별개로, 동의해야만 위치를 쓴다.
// unknown: 아직 서버에서 확인하지 않음 / asking: 동의 화면이 떠 있는지
type ConsentState = { status: 'unknown' | 'agreed' | 'notAgreed'; asking: boolean };

const INITIAL: ConsentState = { status: 'unknown', asking: false };
let state = INITIAL;
// 로그아웃하면 값을 올려, 늦게 도착한 이전 계정의 응답을 버린다
let generation = 0;
let loading: Promise<boolean> | null = null;
let asking: { promise: Promise<boolean>; resolve: (agreed: boolean) => void } | null = null;
const listeners = new Set<() => void>();

function setState(next: ConsentState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function finishAsking(agreed: boolean) {
  const current = asking;
  asking = null;
  setState({ ...state, asking: false });
  current?.resolve(agreed);
}

export const locationConsentStore = {
  getState: () => state,
  isAgreed: () => state.status === 'agreed',

  // 서버에서 동의 여부를 확인한다 (화면은 띄우지 않음). 확인하지 못하면 예외
  load(): Promise<boolean> {
    if (state.status !== 'unknown') return Promise.resolve(state.status === 'agreed');
    if (loading) return loading;
    const started = generation;
    const request = locationConsentService.get()
      .then((consent) => {
        if (started !== generation) return false;
        const agreed = consent.agreed && consent.termsVersion === LOCATION_TERMS_VERSION;
        setState({ ...state, status: agreed ? 'agreed' : 'notAgreed' });
        return agreed;
      })
      .finally(() => {
        if (loading === request) loading = null;
      });
    loading = request;
    return request;
  },

  // 위치 기능에 들어가기 전에 부른다. 동의하지 않았으면 동의 화면을 띄우고 선택 결과를 돌려준다
  async require(): Promise<boolean> {
    const started = generation;
    try {
      if (await locationConsentStore.load()) return true;
    } catch (e) {
      notify('위치정보 동의 상태를 확인하지 못했어요', e instanceof Error ? e.message : undefined);
      return false;
    }
    if (started !== generation) return false;
    if (!asking) {
      let resolve: (agreed: boolean) => void = () => {};
      const promise = new Promise<boolean>((done) => { resolve = done; });
      asking = { promise, resolve };
      setState({ ...state, asking: true });
    }
    return asking.promise;
  },

  // 동의 화면의 [동의하고 시작]. 저장에 실패하면 예외 (화면은 그대로)
  async agree() {
    const started = generation;
    await locationConsentService.agree(LOCATION_TERMS_VERSION);
    if (started !== generation) return;
    setState({ ...state, status: 'agreed' });
    finishAsking(true);
  },
  decline() {
    finishAsking(false);
  },

  // 철회: 서버가 저장된 위치 데이터를 지우고, 기기에 남은 마지막 위치와 보내지 못한 산책 좌표도 지운다
  async withdraw() {
    const started = generation;
    await locationConsentService.withdraw();
    if (started === generation) setState({ ...state, status: 'notAgreed' });
    walkDraft.clear();
    await Promise.all([lastLocationStorage.clear(), walkTracking.stop()]);
  },

  reset() {
    generation += 1;
    loading = null;
    asking?.resolve(false);
    asking = null;
    setState(INITIAL);
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useLocationConsent() {
  return useSyncExternalStore(locationConsentStore.subscribe, locationConsentStore.getState, locationConsentStore.getState);
}

onAccountReset(locationConsentStore.reset);
