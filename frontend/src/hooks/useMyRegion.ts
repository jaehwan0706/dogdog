import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { regionService } from '../api/region/regionService';
import { locationConsentStore } from '../store/locationConsentStore';
import type { Region } from '../types/community';

// 커뮤니티 동네. 동네는 현재 위치로만 설정한다 (서버가 좌표를 행정동으로 바꿔 저장하고 좌표는 버림)
export function useMyRegion() {
  const [region, setRegion] = useState<Region | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setting, setSetting] = useState(false);
  const [settingError, setSettingError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setRegion((await regionService.getMyRegion()).region);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '동네 정보를 불러오지 못했어요.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 위치정보 동의 → 기기 위치 권한 → 현재 위치 → 서버에 동네 저장. 성공하면 true
  const setFromCurrentLocation = useCallback(async () => {
    setSetting(true);
    setSettingError(null);
    try {
      if (!(await locationConsentStore.require())) {
        setSettingError('위치정보 이용에 동의해야 동네를 설정할 수 있어요.');
        return false;
      }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setSettingError('위치 권한을 허용해야 동네를 설정할 수 있어요. 기기 설정에서 허용해 주세요.');
        return false;
      }
      // 동네 인증이라 오래된 위치 대신 지금 위치를 받는다
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const result = await regionService.setMyRegion(position.coords.latitude, position.coords.longitude);
      setRegion(result.region);
      return true;
    } catch (e) {
      setSettingError(e instanceof Error ? e.message : '동네를 설정하지 못했어요.');
      return false;
    } finally {
      setSetting(false);
    }
  }, []);

  return { region, loading, loadError, reload: load, setting, settingError, setFromCurrentLocation };
}
