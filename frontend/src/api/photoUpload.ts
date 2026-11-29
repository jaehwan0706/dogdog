import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import type { PickedPhoto } from '../types/photoPin';

export async function appendPhoto(form: FormData, photo: PickedPhoto) {
  if (Platform.OS === 'web') {
    const response = await fetch(photo.uri);
    if (!response.ok) throw new Error('선택한 사진을 읽을 수 없어요. 다시 선택해 주세요.');
    form.append('image', await response.blob(), photo.fileName);
    return;
  }

  // Expo SDK 58의 fetch는 React Native의 { uri, name, type } 대신 파일 바이트를 받는다.
  const file = new File(photo.uri);
  const part = { name: photo.fileName, type: photo.mimeType, bytes: () => file.bytes() };
  form.append('image', part as unknown as Blob);
}
