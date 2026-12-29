import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { isMockAuth } from '../api/auth/authService';

// 이미지 공유는 휴대폰 앱에서만 된다. 서버 없는 미리보기에서는 이미지 모양까지만 볼 수 있다
export const canShareView = isMockAuth;

export async function shareView(_ref: RefObject<ComponentRef<typeof View> | null>, _title: string) {
  throw new Error('이미지 공유는 휴대폰 앱에서 할 수 있어요.');
}
