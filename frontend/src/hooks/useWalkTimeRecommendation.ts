import { recommendationService } from '../api/recommendation/recommendationService';
import { useSelectedDog } from '../store/dogStore';
import { useApproxLocation } from './useApproxLocation';
import { useAsyncData } from './useAsyncData';

// 내 위치 기준 추천 산책 시간. 위치 권한이 없으면 data 는 null 이고 location.status 가 'denied'
export function useWalkTimeRecommendation() {
  const location = useApproxLocation();
  const dogId = useSelectedDog()?.id;
  const position = location.location;

  const request = useAsyncData(
    async () => position ? { dogId, data: await recommendationService.getWalkTimes(position, dogId) } : null,
    [position?.latitude, position?.longitude, dogId],
  );

  // 반려견을 바꾸는 순간 이전 반려견의 추천 시간대를 잠깐 표시하지 않는다.
  const data = request.data?.dogId === dogId ? request.data?.data ?? null : null;
  return { location, recommendation: { ...request, data } };
}
