import type { PushSettings } from '../api/push/pushService';
import { deviceJson } from './deviceJson';
import type { ReminderPermission } from './walkReminderSettings';

// 푸시는 휴대폰 앱에서만 받는다. 서버 없는 미리보기에서는 켜고 끈 값만 저장한다
const settingsKey = (userId: number) => `push-settings-${userId}`;

export const pushNotifications = {
  supported: false,
  load: (userId: number): PushSettings => ({ comments: false, recruits: false, ...deviceJson.read<PushSettings>(settingsKey(userId)) }),
  requestPermission: async (): Promise<ReminderPermission> => 'blocked',
  change: async (userId: number, settings: PushSettings) => deviceJson.write(settingsKey(userId), settings),
  shouldOffer: (_userId: number) => false,
  markOffered: (_userId: number) => {},
  sync: async (_userId: number) => {},
  forget: (userId: number) => deviceJson.remove(settingsKey(userId)),
  onOpenPost: (_open: (postId: number) => void) => () => {},
};
