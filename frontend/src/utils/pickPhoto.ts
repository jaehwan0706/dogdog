import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';
import type { PickedPhoto } from '../types/photoPin';
import type { ProfilePhotoSource } from './profilePhotoCrop';
import { confirmAction } from './dialog';

export type PhotoSource = 'camera' | 'library';

// 서버 업로드 한도(10MB) 안에 들어오도록 화질을 낮춰서 받는다
const QUALITY = 0.7;

function toPickedPhoto(asset: ImagePicker.ImagePickerAsset): PickedPhoto {
  const mimeType = asset.mimeType ?? 'image/jpeg';
  return {
    uri: asset.uri,
    mimeType,
    fileName: asset.fileName ?? `photo.${mimeType.split('/')[1] ?? 'jpg'}`,
  };
}

// 프로필에 한해 원본의 크기를 함께 받아 원형 크롭을 적용한다. 기존 사진 핀/게시글 선택 방식은 그대로 둔다.
export async function pickProfilePhoto(): Promise<ProfilePhotoSource | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const width = Math.round(asset.width);
  const height = Math.round(asset.height);
  if (!(width > 0 && height > 0)) throw new Error('사진 크기를 확인할 수 없어요. 다른 사진을 선택해 주세요.');
  return { ...toPickedPhoto(asset), width, height };
}

// 앨범에서 여러 장 고르기 (최대 limit 장). 취소하면 빈 배열
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  if (limit <= 0) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: QUALITY,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
  });
  return result.canceled ? [] : result.assets.slice(0, limit).map(toPickedPhoto);
}

// 카메라로 찍거나 앨범에서 고른 사진 1장. 취소했거나 권한이 없으면 null
export async function pickPhoto(source: PhotoSource): Promise<PickedPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      confirmAction({
        title: '카메라 권한이 필요해요',
        message: '설정에서 카메라 권한을 허용하면 사진 핀을 남길 수 있어요.',
        confirmText: '설정 열기',
        onConfirm: () => Linking.openSettings(),
      });
      return null;
    }
  }
  // 앨범은 시스템 사진 선택기를 써서 별도 권한 요청이 필요 없음 (iOS 14+, Android 13+)
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: QUALITY };
  const result = source === 'camera'
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);

  const asset = result.canceled ? null : result.assets[0];
  return asset ? toPickedPhoto(asset) : null;
}
