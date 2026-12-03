import { useSyncExternalStore } from 'react';
import { dogService } from '../api/dog/dogService';
import { onAccountReset } from './accountState';
import type { Dog } from '../types/dog';

// 내 반려견 목록. 홈·마이페이지·온보딩이 같은 목록을 보도록 한 곳에 둔다.
// dogs 가 null 이면 아직 불러오지 않은 상태, [] 이면 등록된 반려견이 없는 상태(온보딩 대상)
type DogState = { dogs: Dog[] | null; error: string | null };

let state: DogState = { dogs: null, error: null };
// 로그아웃하면 값을 올려, 늦게 도착한 이전 계정의 응답을 버린다
let generation = 0;
const listeners = new Set<() => void>();

function setState(next: DogState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const dogStore = {
  getState: () => state,
  async load() {
    const started = generation;
    setState({ ...state, error: null });
    try {
      const dogs = await dogService.getMyDogs();
      if (started === generation) setState({ dogs, error: null });
    } catch (e) {
      if (started !== generation) return;
      setState({ ...state, error: e instanceof Error ? e.message : '반려견 정보를 불러오지 못했어요.' });
    }
  },
  // 생성·수정 후 목록에 바로 반영
  upsert(dog: Dog) {
    const dogs = state.dogs ?? [];
    setState({ ...state, dogs: dogs.some((item) => item.id === dog.id) ? dogs.map((item) => (item.id === dog.id ? dog : item)) : [...dogs, dog] });
  },
  async refreshPhoto(dogId: number, expiredUrl: string) {
    const { profileImageUrl } = await dogService.getDog(dogId);
    const dog = state.dogs?.find((item) => item.id === dogId);
    if (dog?.profileImageUrl === expiredUrl) dogStore.upsert({ ...dog, profileImageUrl });
  },
  remove(dogId: number) {
    setState({ ...state, dogs: (state.dogs ?? []).filter((item) => item.id !== dogId) });
  },
  reset() {
    generation += 1;
    setState({ dogs: null, error: null });
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useDogs() {
  return useSyncExternalStore(dogStore.subscribe, dogStore.getState, dogStore.getState);
}

// 첫 번째로 등록한 반려견을 대표 반려견으로 쓴다
export function useMainDog() {
  return useDogs().dogs?.[0] ?? null;
}

onAccountReset(dogStore.reset);
