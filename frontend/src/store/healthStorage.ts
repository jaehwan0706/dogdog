import { Directory, File, Paths } from 'expo-file-system';
import type { HealthMonth } from '../types/health';

const userDir = (userId: number) => new Directory(Paths.document, 'health-records', String(userId));
const dogDir = (userId: number, dogId: number) => new Directory(userDir(userId), String(dogId));
const monthFile = (userId: number, dogId: number, month: string) => new File(dogDir(userId, dogId), `${month}.json`);

// 1.1.0 까지 기기에만 저장하던 건강 기록. 새 기록은 서버(healthService)에 저장하고,
// 여기 남은 기록은 이용자가 동의하면 서버로 옮긴 뒤 지운다. 계정·반려견·달마다 파일이 따로 있다
export const healthStorage = {
  async load(userId: number, dogId: number, month: string): Promise<HealthMonth> {
    const file = monthFile(userId, dogId, month);
    return file.exists ? JSON.parse(await file.text()) as HealthMonth : {};
  },
  async loadAll(userId: number, dogId: number): Promise<HealthMonth> {
    const dir = dogDir(userId, dogId);
    if (!dir.exists) return {};
    const files = dir.list().filter((item): item is File => item instanceof File && item.name.endsWith('.json'));
    const months = await Promise.all(files.map(async (file) => JSON.parse(await file.text()) as HealthMonth));
    return Object.assign({}, ...months);
  },
  async removeDate(userId: number, dogId: number, date: string) {
    const month = date.slice(0, 7);
    const records = await healthStorage.load(userId, dogId, month);
    if (!records[date]) return;
    delete records[date];
    await monthFile(userId, dogId, month).write(JSON.stringify(records));
  },
  async clearDog(userId: number, dogId: number) { const dir = dogDir(userId, dogId); if (dir.exists) dir.delete(); },
  async clearUser(userId: number) { const dir = userDir(userId); if (dir.exists) dir.delete(); },
};
