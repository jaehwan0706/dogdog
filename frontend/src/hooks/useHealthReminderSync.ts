import { useEffect } from 'react';
import { AppState } from 'react-native';
import { authStore } from '../store/authStore';
import { dogStore, useDogs } from '../store/dogStore';
import { healthReminder } from '../store/healthReminder';

export function syncHealthReminder() {
  const userId = authStore.getSession()?.user.id;
  const { dogs } = dogStore.getState();
  if (userId !== undefined && dogs !== null && healthReminder.supported) healthReminder.sync(userId, dogs);
}

// 로그인한 동안 앱을 열 때, 반려견 이름이 바뀌거나 반려견을 지울 때 예방접종·약 알림을 다시 예약한다
export function useHealthReminderSync() {
  const { dogs } = useDogs();
  const key = dogs?.map((dog) => `${dog.id}:${dog.name}`).join('|');
  useEffect(() => {
    if (key === undefined) return undefined;
    syncHealthReminder();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncHealthReminder();
    });
    return () => subscription.remove();
  }, [key]);
}
