import type { PickedPhoto } from '../types/photoPin';

export type PhotoDimensions = { width: number; height: number };
export type ProfilePhotoSource = PickedPhoto & PhotoDimensions;
export type PhotoCrop = { x: number; y: number; zoom: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function maxCropZoom({ width, height }: PhotoDimensions) {
  return Math.min(4, width, height);
}

export function constrainPhotoCrop(dimensions: PhotoDimensions, crop: PhotoCrop): PhotoCrop {
  const { width, height } = dimensions;
  const zoom = clamp(crop.zoom, 1, maxCropZoom(dimensions));
  const half = Math.min(width, height) / zoom / 2;
  return { zoom, x: clamp(crop.x, half, width - half), y: clamp(crop.y, half, height - half) };
}

export function centeredPhotoCrop({ width, height }: PhotoDimensions): PhotoCrop {
  return { x: width / 2, y: height / 2, zoom: 1 };
}

// 미리보기와 실제로 저장하는 정사각형의 좌표를 같은 방식으로 계산한다.
export function getPhotoCropRect(dimensions: PhotoDimensions, crop: PhotoCrop) {
  const { width, height } = dimensions;
  const { x, y, zoom } = constrainPhotoCrop(dimensions, crop);
  const side = Math.max(1, Math.round(Math.min(width, height) / zoom));
  return {
    originX: clamp(Math.round(x - side / 2), 0, width - side),
    originY: clamp(Math.round(y - side / 2), 0, height - side),
    width: side,
    height: side,
  };
}
