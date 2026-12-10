import { Directory, File, Paths } from 'expo-file-system';
import type { HealthMonth } from '../types/health';

const userDir = (userId: number) => new Directory(Paths.document, 'health-records', String(userId));
const dogDir = (userId: number, dogId: number) => new Directory(userDir(userId), String(dogId));
const monthFile = (userId: number, dogId: number, month: string) => new File(dogDir(userId, dogId), `${month}.json`);

// 서버에 전송하지 않는 기기 내 반려견 기록. 계정·반려견마다 저장소를 분리한다.
export const healthStorage = {
  async load(userId: number, dogId: number, month: string): Promise<HealthMonth> {
    const file = monthFile(userId, dogId, month);
    return file.exists ? JSON.parse(await file.text()) as HealthMonth : {};
  },
  async save(userId: number, dogId: number, month: string, records: HealthMonth) {
    dogDir(userId, dogId).create({ intermediates: true, idempotent: true });
    const file = monthFile(userId, dogId, month);
    if (!file.exists) file.create();
    file.write(JSON.stringify(records));
  },
  async clearDog(userId: number, dogId: number) { const dir = dogDir(userId, dogId); if (dir.exists) dir.delete(); },
  async clearUser(userId: number) { const dir = userDir(userId); if (dir.exists) dir.delete(); },
};
