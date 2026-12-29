import type { HealthMonth, HealthRecord } from '../../types/health';
import { isMockAuth } from '../auth/authService';
import { apiRequest } from '../client';

// 서버가 한 번에 옮겨 받는 날짜 수 (HealthDtos.MAX_IMPORT)
const IMPORT_BATCH = 100;

type HealthRecordResponse = HealthRecord & { date: string };

const httpHealthService = {
  // month: yyyy-MM
  async getMonth(dogId: number, month: string): Promise<HealthMonth> {
    const records = await apiRequest<HealthRecordResponse[]>(`/dogs/${dogId}/health-records`, { query: { month } });
    return Object.fromEntries(records.map(({ date, ...record }) => [date, record]));
  },
  save: (dogId: number, date: string, record: HealthRecord) =>
    apiRequest<unknown>(`/dogs/${dogId}/health-records/${date}`, { method: 'PUT', body: record }),
  remove: (dogId: number, date: string) => apiRequest<void>(`/dogs/${dogId}/health-records/${date}`, { method: 'DELETE' }),
  // 기기에만 있던 기록 옮기기. 서버에 이미 있는 날짜는 서버 기록을 그대로 두므로 중간에 끊겨도 다시 하면 된다
  async importRecords(dogId: number, records: HealthMonth) {
    const items = Object.entries(records).map(([date, record]) => ({ date, record }));
    for (let i = 0; i < items.length; i += IMPORT_BATCH) {
      await apiRequest<unknown>(`/dogs/${dogId}/health-records/import`, { method: 'POST', body: { records: items.slice(i, i + IMPORT_BATCH) } });
    }
  },
};

// 서버 없이 실행할 때: 앱을 켜 있는 동안만 메모리에 저장
const mockRecords = new Map<number, HealthMonth>();

const mockHealthService: typeof httpHealthService = {
  getMonth: async (dogId, month) =>
    Object.fromEntries(Object.entries(mockRecords.get(dogId) ?? {}).filter(([date]) => date.startsWith(month))),
  async save(dogId, date, record) {
    mockRecords.set(dogId, { ...mockRecords.get(dogId), [date]: record });
  },
  async remove(dogId, date) {
    const next = { ...mockRecords.get(dogId) };
    delete next[date];
    mockRecords.set(dogId, next);
  },
  async importRecords(dogId, records) {
    mockRecords.set(dogId, { ...records, ...mockRecords.get(dogId) });
  },
};

export const healthService = isMockAuth ? mockHealthService : httpHealthService;
