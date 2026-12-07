import type { HealthMonth } from '../types/health';

const userKey = (userId: number) => `dangsanchaek.health.${userId}.`;
const dogKey = (userId: number, dogId: number) => `${userKey(userId)}${dogId}.`;
function clearPrefix(prefix: string) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) localStorage.removeItem(key);
  }
}

export const healthStorage = {
  async load(userId: number, dogId: number, month: string): Promise<HealthMonth> {
    return JSON.parse(localStorage.getItem(`${dogKey(userId, dogId)}${month}`) ?? '{}') as HealthMonth;
  },
  async save(userId: number, dogId: number, month: string, records: HealthMonth) {
    localStorage.setItem(`${dogKey(userId, dogId)}${month}`, JSON.stringify(records));
  },
  async clearDog(userId: number, dogId: number) { clearPrefix(dogKey(userId, dogId)); },
  async clearUser(userId: number) { clearPrefix(userKey(userId)); },
};
