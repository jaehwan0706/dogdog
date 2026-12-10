import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { regionService } from '../api/region/regionService';
import { locationConsentStore } from '../store/locationConsentStore';
import type { Region } from '../types/community';

async function getCurrentCoordinates() {
  if (Platform.OS === 'web') {
    // Expo 웹 위치 조회의 기본값은 오래된 위치도 허용하고 제한 시간이 없다.
    // 동네 인증은 현재 위치가 필요하므로 브라우저 권한과 조회를 한 번에 처리한다.
    return new Promise<{ latitude: number; longitude: number }>((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('이 브라우저에서는 위치를 확인할 수 없어요.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
        ({ code }) => reject(new Error(code === 1
          ? '위치 권한을 허용해야 동네를 설정할 수 있어요. 브라우저 설정에서 허용해 주세요.'
          : '현재 위치를 확인하지 못했어요. 위치 서비스를 확인하고 다시 시도해 주세요.')),
        { maximumAge: 0, timeout: 15000, enableHighAccuracy: false },
      );
    });
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('위치 권한을 허용해야 동네를 설정할 수 있어요. 기기 설정에서 허용해 주세요.');
  return (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords;
}

// 커뮤니티 동네. 동네는 현재 위치로만 설정한다 (서버가 좌표를 행정동으로 바꿔 저장하고 좌표는 버림)
export function useMyRegion() {
  const [region, setRegion] = useState<Region | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setting, setSetting] = useState(false);
  const [settingError, setSettingError] = useState<string | null>(null);
  const loadId = useRef(0);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    setLoadError(null);
    try {
      const result = await regionService.getMyRegion();
      if (id === loadId.current) setRegion(result.region);
    } catch (e) {
      if (id === loadId.current) setLoadError(e instanceof Error ? e.message : '동네 정보를 불러오지 못했어요.');
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, []);

  // 탭은 다시 방문해도 남아 있으므로 위치정보 동의 철회 등 다른 화면에서
  // 변경된 동네를 확인하기 위해 화면에 돌아올 때마다 서버 상태를 갱신한다.
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // 위치정보 동의 → 기기 위치 권한 → 현재 위치 → 서버에 동네 저장. 성공하면 true
  const setFromCurrentLocation = useCallback(async () => {
    setSetting(true);
    setSettingError(null);
    try {
      if (!(await locationConsentStore.require())) {
        setSettingError('위치정보 이용에 동의해야 동네를 설정할 수 있어요.');
        return false;
      }
      // 동네 인증이라 오래된 위치 대신 지금 위치를 받는다
      const { latitude, longitude } = await getCurrentCoordinates();
      if (!locationConsentStore.isAgreed()) return false;
      const result = await regionService.setMyRegion(latitude, longitude);
      // 앞서 시작한 동네 조회가 새로 저장한 정보를 덮어쓰지 않게 한다.
      loadId.current += 1;
      setLoading(false);
      setLoadError(null);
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
