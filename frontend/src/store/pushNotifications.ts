import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isMockAuth } from '../api/auth/authService';
import { pushService, type PushSettings } from '../api/push/pushService';
import { onAccountReset } from './accountState';
import { authStore } from './authStore';
import { deviceJson } from './deviceJson';
import type { ReminderPermission } from './walkReminderSettings';

// 댓글·모집 신청 푸시. 켜고 끈 값은 계정별로 기기에 두고, 켰을 때만 이 기기의 토큰을 서버에 등록한다.
// 안드로이드 채널 id 는 서버(ExpoPushSender.CHANNEL_ID)와 같아야 한다
const CHANNEL_ID = 'community';
const OFF: PushSettings = { comments: false, recruits: false };
const settingsKey = (userId: number) => `push-settings-${userId}`;
// 로그아웃할 때 authService 가 읽어 서버에 보낸다
const TOKEN_KEY = 'push-token';

type Saved = PushSettings & { asked?: boolean };

const load = (userId: number): Saved => ({ ...OFF, ...deviceJson.read<Saved>(settingsKey(userId)) });
const isOn = (settings: PushSettings) => settings.comments || settings.recruits;

async function getToken(): Promise<string> {
  try {
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    deviceJson.write(TOKEN_KEY, token);
    return token;
  } catch (e) {
    if (__DEV__) console.warn('[push] 토큰을 받지 못했습니다.', e);
    throw new Error('이 기기에서 푸시 알림을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

export const pushNotifications = {
  supported: true,
  load,

  async requestPermission(): Promise<ReminderPermission> {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, { name: '댓글·모집 신청', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return asked.granted ? 'granted' : 'blocked';
  },

  // 서버에 저장된 뒤에만 기기 설정을 바꾼다. 실패하면 예외 (화면은 이전 값으로 되돌린다)
  async change(userId: number, settings: PushSettings) {
    if (!isMockAuth) await pushService.register(await getToken(), settings);
    deviceJson.write(settingsKey(userId), { ...settings, asked: true } satisfies Saved);
  },

  // 글을 처음 올렸을 때 한 번만 권하도록, 물어봤음을 적어 둔다
  shouldOffer(userId: number) {
    const saved = load(userId);
    return !saved.asked && !isOn(saved);
  },
  markOffered: (userId: number) => deviceJson.write(settingsKey(userId), { ...load(userId), asked: true } satisfies Saved),

  // 앱을 열 때: 토큰은 바뀔 수 있고 로그아웃하면 서버에서 지워지므로, 켜 둔 기기는 다시 등록한다
  async sync(userId: number) {
    const settings = load(userId);
    if (isMockAuth || !isOn(settings) || !(await Notifications.getPermissionsAsync()).granted) return;
    const token = await getToken();
    if (authStore.getSession()?.user.id !== userId) return;
    await pushService.register(token, { comments: settings.comments, recruits: settings.recruits });
  },

  forget: (userId: number) => deviceJson.remove(settingsKey(userId)),

  // 알림을 누르면 글 번호를 넘긴다. 꺼져 있던 앱을 알림으로 연 경우도 포함한다
  onOpenPost(open: (postId: number) => void) {
    const handle = (response: Notifications.NotificationResponse | null) => {
      const postId = Number(response?.notification.request.content.data?.postId);
      if (!Number.isInteger(postId) || postId <= 0) return;
      Notifications.clearLastNotificationResponse();
      open(postId);
    };
    handle(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    return () => subscription.remove();
  },
};

// 로그아웃·탈퇴·세션 만료: 서버에 알리지 못했더라도(오프라인) 이 기기가 이전 계정의 푸시를 받지 않게 한다
onAccountReset(() => {
  if (!deviceJson.read<string>(TOKEN_KEY)) return;
  deviceJson.remove(TOKEN_KEY);
  Notifications.unregisterForNotificationsAsync().catch(() => {});
});
