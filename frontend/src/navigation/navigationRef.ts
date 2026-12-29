import { createNavigationContainerRef } from '@react-navigation/native';
import { notify } from '../utils/dialog';
import type { RootStackParamList } from './RootNavigator';

// 화면 밖(알림, 오류 보고)에서 화면을 옮기거나 지금 화면을 알아볼 때 쓴다
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

let pendingPostId: number | null = null;

// 알림을 누르면 그 글을 연다. 로그인·온보딩 중이라 화면이 아직 없으면 준비된 뒤에 연다
export function openPost(postId: number) {
  if (!navigationRef.isReady()) {
    pendingPostId = postId;
    return;
  }
  // 산책 기록 화면을 벗어나면 기록이 끊기므로 산책 중에는 옮기지 않는다
  if (navigationRef.getRootState()?.routes.some((route) => route.name === 'Walk')) {
    notify('산책을 기록하고 있어요', '새 소식은 산책을 마친 뒤 커뮤니티에서 확인해 주세요.');
    return;
  }
  navigationRef.navigate('Tabs', { screen: '커뮤니티', params: { screen: 'PostDetail', params: { postId }, initial: false } }, { pop: true });
}

export function openPendingPost() {
  if (pendingPostId === null) return;
  const postId = pendingPostId;
  pendingPostId = null;
  openPost(postId);
}

// 로그아웃하면 이전 계정이 누른 알림은 잊는다
export function clearPendingPost() {
  pendingPostId = null;
}
