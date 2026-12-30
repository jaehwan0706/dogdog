import { useEffect } from 'react';
import { AppState } from 'react-native';
import { walkService } from '../api/walk/walkService';
import { authStore } from '../store/authStore';
import { useSelectedDog } from '../store/dogStore';
import { walkReminder } from '../store/walkReminder';
import { isCountedWalk, toDateKey, walkIncludesDog } from '../utils/walkStats';

// dogId 를 주면 그 반려견이 산책했는지만 본다. 반려견이 여럿이면 다른 아이를 산책시켰다고
// 이 아이 알림까지 건너뛰면 안 되기 때문 (dogId 가 없으면 예전처럼 계정 전체 기준)
async function hasWalkedToday(dogId: number | undefined) {
  const today = toDateKey(new Date());
  const walks = (await walkService.getMyWalks({ from: today, to: today })).filter(isCountedWalk);
  return dogId === undefined ? walks.length > 0 : walks.some((walk) => walkIncludesDog(walk, dogId));
}

export function syncWalkReminder(dogName: string | undefined, dogId?: number) {
  const userId = authStore.getSession()?.user.id;
  if (userId !== undefined && walkReminder.supported) walkReminder.sync(userId, dogName, () => hasWalkedToday(dogId));
}

// 로그인한 동안 앱을 열 때, 선택한 반려견이 바뀔 때 산책 알림을 다시 예약한다
export function useWalkReminderSync() {
  const dog = useSelectedDog();
  useEffect(() => {
    syncWalkReminder(dog?.name, dog?.id);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncWalkReminder(dog?.name, dog?.id);
    });
    return () => subscription.remove();
  }, [dog?.name, dog?.id]);
}
