import { useEffect } from 'react';
import { AppState } from 'react-native';
import { authStore } from '../store/authStore';
import { birthdayReminder } from '../store/birthdayReminder';
import type { BirthdayDog } from '../store/birthdaySchedule';
import { dogStore, useDogs } from '../store/dogStore';

export function syncBirthdayReminder(dogs: BirthdayDog[] | null = dogStore.getState().dogs) {
  const userId = authStore.getSession()?.user.id;
  if (userId !== undefined && dogs !== null && birthdayReminder.supported) birthdayReminder.sync(userId, dogs);
}

// 로그인한 동안 앱을 열 때, 반려견 이름·생일이 바뀌거나 반려견을 지울 때 생일 알림을 다시 예약한다
export function useBirthdayReminderSync() {
  const { dogs } = useDogs();
  const key = dogs?.map((dog) => `${dog.id}:${dog.name}:${dog.birthDate ?? ''}`).join('|');
  useEffect(() => {
    if (key === undefined) return undefined;
    syncBirthdayReminder();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncBirthdayReminder();
    });
    return () => subscription.remove();
  }, [key]);
}
