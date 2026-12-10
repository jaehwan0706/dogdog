import type { PickedPhoto } from '../types/photoPin';
import { getPhotoCropRect, type PhotoCrop, type ProfilePhotoSource } from './profilePhotoCrop';

export async function cropProfilePhoto(source: ProfilePhotoSource, crop: PhotoCrop): Promise<PickedPhoto> {
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const area = getPhotoCropRect(source, crop);
  const context = ImageManipulator.manipulate(source.uri);
  try {
    context.crop(area);
    if (area.width > 1024) context.resize({ width: 1024, height: 1024 });
    const image = await context.renderAsync();
    try {
      const preserveTransparency = ['image/png', 'image/webp'].includes(source.mimeType.toLowerCase());
      const result = await image.saveAsync({ format: preserveTransparency ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.9 });
      return { uri: result.uri, mimeType: preserveTransparency ? 'image/png' : 'image/jpeg', fileName: preserveTransparency ? 'profile.png' : 'profile.jpg' };
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}
