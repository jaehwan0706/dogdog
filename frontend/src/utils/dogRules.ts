// 서버 DogDtos 의 몸무게 범위와 같은 값
export const MIN_DOG_WEIGHT_KG = 0.1;
export const MAX_DOG_WEIGHT_KG = 150;

// 몸무게 입력이 잘못됐으면 안내 문구, 비었거나 맞으면 null
export function dogWeightError(text: string) {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return '몸무게는 숫자로 입력해 주세요. (소수점 둘째 자리까지)';
  const weight = Number(value);
  if (weight < MIN_DOG_WEIGHT_KG || weight > MAX_DOG_WEIGHT_KG) return `몸무게는 ${MIN_DOG_WEIGHT_KG}~${MAX_DOG_WEIGHT_KG}kg 사이로 입력해 주세요.`;
  return null;
}
