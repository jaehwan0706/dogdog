import type { PickedPhoto } from '../types/photoPin';
import { getPhotoCropRect, type PhotoCrop, type ProfilePhotoSource } from './profilePhotoCrop';

// 웹에서는 브라우저의 기본 이미지 디코더와 Canvas를 사용한다. 별도 Expo 네이티브 모듈이나 지연 번들 로딩에 의존하지 않는다.
export async function cropProfilePhoto(source: ProfilePhotoSource, crop: PhotoCrop): Promise<PickedPhoto> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const selected = new Image();
    selected.onload = () => resolve(selected);
    selected.onerror = () => reject(new Error('Image decoding failed'));
    selected.src = source.uri;
  });
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid image dimensions');
  const area = getPhotoCropRect(source, crop);
  const scaleX = image.naturalWidth / source.width;
  const scaleY = image.naturalHeight / source.height;
  const canvas = document.createElement('canvas');
  const size = Math.min(area.width, 1024);
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');
  const mimeType = ['image/png', 'image/webp'].includes(source.mimeType.toLowerCase()) ? 'image/png' : 'image/jpeg';
  try {
    // 큰 원본 전체를 캔버스로 복사하지 않고 필요한 영역만 바로 최종 출력 크기로 그린다.
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, area.originX * scaleX, area.originY * scaleY, area.width * scaleX, area.height * scaleY, 0, 0, size, size);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(value => value ? resolve(value) : reject(new Error('Canvas encoding failed')), mimeType, 0.9);
    });
    const outputType = blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    return { uri: URL.createObjectURL(blob), mimeType: outputType, fileName: outputType === 'image/jpeg' ? 'profile.jpg' : 'profile.png' };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
