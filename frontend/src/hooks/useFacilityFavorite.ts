import { useEffect, useState } from 'react';
import { facilityService } from '../api/facility/facilityService';
import { notify } from '../utils/dialog';

// 시설 상세의 즐겨찾기 상태. 내 즐겨찾기 목록으로 처음 상태를 알고, 누르면 먼저 바꿔 보여준 뒤 실패하면 되돌린다
export function useFacilityFavorite(facilityId: number) {
  const [favorite, setFavorite] = useState<boolean | null>(null); // null: 아직 모름
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setFavorite(null);
    facilityService.getFavorites()
      .then((list) => { if (active) setFavorite(list.some((item) => item.id === facilityId)); })
      .catch(() => { if (active) setFavorite(false); });
    return () => { active = false; };
  }, [facilityId]);

  const toggle = async () => {
    if (favorite === null || saving) return;
    const next = !favorite;
    setFavorite(next);
    setSaving(true);
    try {
      await (next ? facilityService.addFavorite(facilityId) : facilityService.removeFavorite(facilityId));
    } catch (e) {
      setFavorite(!next);
      notify(next ? '즐겨찾기에 추가하지 못했어요' : '즐겨찾기를 해제하지 못했어요', e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return { favorite, saving, toggle };
}
