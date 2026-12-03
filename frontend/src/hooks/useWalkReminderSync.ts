import { useEffect } from 'react';
import { AppState } from 'react-native';
import { walkService } from '../api/walk/walkService';
import { authStore } from '../store/authStore';
import { useMainDog } from '../store/dogStore';
import { walkReminder } from '../store/walkReminder';
import { toDateKey } from '../utils/walkStats';

async function hasWalkedToday() {
  const today = toDateKey(new Date());
  return (await walkService.getMyWalks({ from: today, to: today })).length > 0;
}

export function syncWalkReminder(dogName: string | undefined) {
  const userId = authStore.getSession()?.user.id;
  if (userId !== undefined && walkReminder.supported) walkReminder.sync(userId, dogName, hasWalkedToday);
}

// 로그인한 동안 앱을 열 때, 대표 반려견 이름이 바뀔 때 산책 알림을 다시 예약한다
export function useWalkReminderSync() {
  const dogName = useMainDog()?.name;
  useEffect(() => {
    syncWalkReminder(dogName);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncWalkReminder(dogName);
    });
    return () => subscription.remove();
  }, [dogName]);
}
