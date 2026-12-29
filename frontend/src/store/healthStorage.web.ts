import type { HealthMonth } from '../types/health';

const userKey = (userId: number) => `dangsanchaek.health.${userId}.`;
const dogKey = (userId: number, dogId: number) => `${userKey(userId)}${dogId}.`;
function clearPrefix(prefix: string) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) localStorage.removeItem(key);
  }
}

// 예전에 기기에만 저장하던 건강 기록 (규칙은 healthStorage.ts 와 같음)
export const healthStorage = {
  async load(userId: number, dogId: number, month: string): Promise<HealthMonth> {
    return JSON.parse(localStorage.getItem(`${dogKey(userId, dogId)}${month}`) ?? '{}') as HealthMonth;
  },
  async loadAll(userId: number, dogId: number): Promise<HealthMonth> {
    const all: HealthMonth = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(dogKey(userId, dogId))) Object.assign(all, JSON.parse(localStorage.getItem(key) ?? '{}'));
    }
    return all;
  },
  async removeDate(userId: number, dogId: number, date: string) {
    const month = date.slice(0, 7);
    const records = await healthStorage.load(userId, dogId, month);
    if (!records[date]) return;
    delete records[date];
    localStorage.setItem(`${dogKey(userId, dogId)}${month}`, JSON.stringify(records));
  },
  async clearDog(userId: number, dogId: number) { clearPrefix(dogKey(userId, dogId)); },
  async clearUser(userId: number) { clearPrefix(userKey(userId)); },
};
