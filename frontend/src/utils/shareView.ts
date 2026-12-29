import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

export const canShareView = true;

// 화면의 한 부분을 이미지로 만들어 기기의 공유 창을 연다. 만든 파일은 공유가 끝나면 지운다
export async function shareView(ref: RefObject<ComponentRef<typeof View> | null>, title: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('이 기기에서는 이미지를 공유할 수 없어요.');
  const path = await captureRef(ref, { format: 'png', result: 'tmpfile', width: 1080, height: 1350 });
  const uri = path.startsWith('file://') ? path : `file://${path}`;
  try {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
  } finally {
    releaseCapture(uri);
  }
}
