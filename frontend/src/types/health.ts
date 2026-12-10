export type HealthRecord = {
  vomiting: boolean;
  vomitType: string | null;
  vomitCount: number;
  appetite: 'normal' | 'reduced' | 'none' | null;
  stool: 'normal' | 'loose' | 'constipation' | null;
  energy: 'active' | 'low' | null;
  treatment: boolean;
  memo: string;
};

export type HealthMonth = Record<string, HealthRecord>;

export const emptyHealthRecord: HealthRecord = {
  vomiting: false, vomitType: null, vomitCount: 1,
  appetite: null, stool: null, energy: null, treatment: false, memo: '',
};

export function healthIndicators(record: HealthRecord) {
  const indicators: ('vomit' | 'attention' | 'treatment' | 'good')[] = [];
  if (record.vomiting) indicators.push('vomit');
  if ((record.stool && record.stool !== 'normal') || (record.appetite && record.appetite !== 'normal') || record.energy === 'low') indicators.push('attention');
  if (record.treatment) indicators.push('treatment');
  if (!indicators.length && record.appetite === 'normal' && record.stool === 'normal' && record.energy === 'active') indicators.push('good');
  return indicators;
}
