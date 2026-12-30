import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { onAccountReset } from './accountState';
import { healthAlarms } from './healthReminderSchedule';
import { healthReminderStorage } from './healthReminderStorage';
import type { ReminderPermission } from './walkReminderSettings';

// 예방접종·약 알림을 기기에 예약한다. 앱을 열거나 알림·반려견이 바뀔 때마다 다시 채운다 (birthdayReminder 와 같은 방식)
const CHANNEL_ID = 'dog-health';
const ID_PREFIX = 'dog-health-';

let queue: Promise<void> = Promise.resolve();
let generation = 0;

function enqueue(action: () => Promise<void>) {
  queue = queue.then(action).catch((e) => console.warn('[healthReminder]', e));
  return queue;
}

async function cancelScheduled() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter(({ identifier }) => identifier.startsWith(ID_PREFIX))
    .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
}

export const healthReminder = {
  supported: true,

  async requestPermission(): Promise<ReminderPermission> {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: '예방접종·약 알림', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return asked.granted ? 'granted' : 'blocked';
  },

  sync(userId: number, dogs: { id: number; name: string }[]) {
    const started = ++generation;
    return enqueue(async () => {
      await cancelScheduled();
      const alarms = healthAlarms(healthReminderStorage.load(userId), dogs, new Date());
      if (alarms.length === 0 || !(await Notifications.getPermissionsAsync()).granted) return;
      for (const [index, alarm] of alarms.entries()) {
        if (started !== generation) return;
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${index}`,
          content: { title: alarm.title, body: alarm.body, data: { healthReminder: true } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: alarm.date, channelId: CHANNEL_ID },
        });
      }
    });
  },

  cancelAll() {
    generation += 1;
    return enqueue(cancelScheduled);
  },
};

onAccountReset(healthReminder.cancelAll);
