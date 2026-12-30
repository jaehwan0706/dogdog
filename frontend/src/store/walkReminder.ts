import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { withJosa } from '../utils/format';
import { onAccountReset } from './accountState';
import { DEFAULT_REMINDER, parseReminder, type ReminderPermission, type ReminderSettings } from './walkReminderSettings';

// 매일 산책 알림. 서버 없이 기기에 예약하고, 설정은 계정별로 기기에 저장한다.
// "오늘 이미 산책했으면 건너뛰기" 를 하려고 매일 반복 대신 앞으로 30일치를 하루 1건씩 예약하고, 앱을 열거나 산책을 마칠 때마다 다시 채운다.
// (반복 예약은 특정 날만 뺄 수 없다. iOS 는 예약을 64건까지 받는다)
const DAYS = 30;
const CHANNEL_ID = 'walk-reminder';
const ID_PREFIX = 'walk-reminder-';
const storageKey = (userId: number) => `dangsanchaek.walkReminder.${userId}`;

// 앱을 보고 있을 때는 산책·생일 알림을 띄우지 않는다. 댓글·신청 푸시(postId 가 있음)와 예방접종·약 알림은 화면만 봐서는 알 수 없어 띄운다
Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const show = request.content.data?.postId !== undefined || request.content.data?.healthReminder === true;
    return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
  },
});

// 예약·취소가 겹치지 않도록 순서대로 처리하고, 로그아웃하면 값을 올려 진행 중이던 예약을 멈춘다
let queue: Promise<void> = Promise.resolve();
let generation = 0;

function enqueue(action: () => Promise<void>) {
  queue = queue.then(action).catch((e) => console.warn('[walkReminder]', e));
  return queue;
}

async function cancelScheduled() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter(({ identifier }) => identifier.startsWith(ID_PREFIX))
    .map(({ identifier }) => Notifications.cancelScheduledNotificationAsync(identifier)));
}

export const walkReminder = {
  supported: true,

  load: async (userId: number): Promise<ReminderSettings> => {
    const raw = await SecureStore.getItemAsync(storageKey(userId)).catch(() => null);
    return raw ? parseReminder(raw) : DEFAULT_REMINDER;
  },
  save: (userId: number, settings: ReminderSettings) =>
    SecureStore.setItemAsync(storageKey(userId), JSON.stringify(settings)),

  // 알림 권한을 확인하고, 아직 묻지 않았으면 묻는다
  async requestPermission(): Promise<ReminderPermission> {
    if (Platform.OS === 'android') {
      // Android 13 이상은 채널이 있어야 권한 창이 뜬다
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: '산책 알림', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return asked.granted ? 'granted' : 'blocked';
  },

  // 저장된 설정대로 예약을 다시 채운다
  sync(userId: number, dogName: string | undefined, hasWalkedToday: () => Promise<boolean>) {
    const started = ++generation;
    return enqueue(async () => {
      await cancelScheduled();
      const settings = await walkReminder.load(userId);
      if (!settings.enabled || !(await Notifications.getPermissionsAsync()).granted) return;
      const skipToday = await hasWalkedToday().catch(() => false);
      const now = new Date();
      for (let day = 0; day < DAYS; day += 1) {
        if (started !== generation) return;
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, settings.hour, settings.minute);
        if (date <= now || (day === 0 && skipToday)) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${day}`,
          content: {
            title: '댕산책',
            body: dogName ? `오늘 ${withJosa(dogName, '이랑', '랑')} 산책 어때요? 🐾` : '오늘 산책 어때요? 🐾',
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
        });
      }
    });
  },

  // 로그아웃·탈퇴·계정 전환: 예약을 모두 취소한다 (설정은 남아 같은 계정으로 다시 로그인하면 이어진다)
  cancelAll() {
    generation += 1;
    return enqueue(cancelScheduled);
  },
  // 탈퇴한 계정의 설정까지 지운다
  forget: (userId: number) => SecureStore.deleteItemAsync(storageKey(userId)).catch(() => {}),
};

onAccountReset(walkReminder.cancelAll);
