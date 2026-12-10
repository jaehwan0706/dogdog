import assert from 'node:assert/strict';
import test from 'node:test';
import { centeredPhotoCrop, constrainPhotoCrop, getPhotoCropRect } from '../src/utils/profilePhotoCrop.ts';

test('starts with a centered square that matches the circular preview', () => {
  const landscape = { width: 1200, height: 800 };
  const portrait = { width: 800, height: 1200 };
  assert.deepEqual(getPhotoCropRect(landscape, centeredPhotoCrop(landscape)), { originX: 200, originY: 0, width: 800, height: 800 });
  assert.deepEqual(getPhotoCropRect(portrait, centeredPhotoCrop(portrait)), { originX: 0, originY: 200, width: 800, height: 800 });
});

test('zoom and position never expose pixels outside the original', () => {
  for (const width of [1, 7, 320, 1920, 4032]) {
    for (const height of [1, 9, 480, 1080, 3024]) {
      const dimensions = { width, height };
      for (const zoom of [0.5, 1, 1.25, 2.7, 4, 10]) {
        for (const x of [-100, width / 2, width + 100]) {
          for (const y of [-100, height / 2, height + 100]) {
            const rect = getPhotoCropRect(dimensions, constrainPhotoCrop(dimensions, { x, y, zoom }));
            assert.ok(rect.originX >= 0 && rect.originY >= 0 && rect.width >= 1);
            assert.equal(rect.width, rect.height);
            assert.ok(rect.originX + rect.width <= width && rect.originY + rect.height <= height);
          }
        }
      }
    }
  }
});
