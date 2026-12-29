import { useEffect } from 'react';
import { clearPendingPost, openPost } from '../navigation/navigationRef';
import { authStore } from '../store/authStore';
import { pushNotifications } from '../store/pushNotifications';

// 로그인한 동안: 켜 둔 기기를 서버에 다시 등록하고, 누른 알림의 글을 연다
export function usePushNotifications() {
  useEffect(() => {
    const userId = authStore.getSession()?.user.id;
    if (userId !== undefined) pushNotifications.sync(userId).catch(() => {});
    const remove = pushNotifications.onOpenPost(openPost);
    return () => {
      remove();
      clearPendingPost();
    };
  }, []);
}
