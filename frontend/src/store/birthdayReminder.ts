import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { onAccountReset } from './accountState';
import { nextBirthdayAlarms, type BirthdayDog } from './birthdaySchedule';
import type { ReminderPermission } from './walkReminderSettings';

// 반려견 생일 알림. 서버에 저장된 생일로 기기에 예약하고, 켜기·끄기는 계정별로 기기에 저장한다.
// 나이를 알림에 넣으려고 매년 반복 대신 다가오는 생일 1건만 예약하고, 앱을 열거나 반려견 정보가 바뀔 때마다 다시 채운다.
const CHANNEL_ID = 'dog-birthday';
const ID_PREFIX = 'dog-birthday-';
const storageKey = (userId: number) => `dangsanchaek.birthdayReminder.${userId}`;

let queue: Promise<void> = Promise.resolve();
let generation = 0;

function enqueue(action: () => Promise<void>) {
  queue = queue.then(action).catch((e) => console.warn('[birthdayReminder]', e));
  return queue;
}

async function cancelScheduled() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter(({ identifier }) => identifier.startsWith(ID_PREFIX))
    .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
}

export const birthdayReminder = {
  supported: true,

  isEnabled: async (userId: number) => (await SecureStore.getItemAsync(storageKey(userId)).catch(() => null)) === 'on',
  setEnabled: (userId: number, enabled: boolean) => SecureStore.setItemAsync(storageKey(userId), enabled ? 'on' : 'off'),

  async requestPermission(): Promise<ReminderPermission> {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: '반려견 생일 알림', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return asked.granted ? 'granted' : 'blocked';
  },

  // 켜져 있으면 반려견마다 다가오는 생일 오전 9시에 알림을 다시 예약한다
  sync(userId: number, dogs: BirthdayDog[]) {
    const started = ++generation;
    return enqueue(async () => {
      await cancelScheduled();
      if (!(await birthdayReminder.isEnabled(userId)) || !(await Notifications.getPermissionsAsync()).granted) return;
      for (const alarm of nextBirthdayAlarms(dogs, new Date())) {
        if (started !== generation) return;
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${alarm.dogId}`,
          content: { title: alarm.title, body: alarm.body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alarm.date, channelId: CHANNEL_ID },
        });
      }
    });
  },

  cancelAll() {
    generation += 1;
    return enqueue(cancelScheduled);
  },
  forget: (userId: number) => SecureStore.deleteItemAsync(storageKey(userId)).catch(() => {}),
};

onAccountReset(birthdayReminder.cancelAll);
