import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { ApiError } from '../api/client';
import { regionService, type MyRegion } from '../api/region/regionService';
import { locationConsentStore } from '../store/locationConsentStore';
import type { Region } from '../types/community';

// 위치를 쓸 수 없을 때(권한 거부 등). 이때는 동네를 직접 고르게 한다
class LocationUnavailableError extends Error {}

// done: 설정됨 / manual: 위치로 찾을 수 없어 직접 선택이 필요 / failed: 다시 시도할 수 있는 오류
export type RegionSetResult = 'done' | 'manual' | 'failed';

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
        ({ code }) => reject(new (code === 1 ? LocationUnavailableError : Error)(code === 1
          ? '위치 권한을 허용해야 동네를 설정할 수 있어요. 브라우저 설정에서 허용해 주세요.'
          : '현재 위치를 확인하지 못했어요. 위치 서비스를 확인하고 다시 시도해 주세요.')),
        { maximumAge: 0, timeout: 15000, enableHighAccuracy: false },
      );
    });
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationUnavailableError('위치 권한이 없어 현재 위치를 확인하지 못했어요. 동네를 직접 선택하거나 기기 설정에서 허용해 주세요.');
  return (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords;
}

// 커뮤니티 동네. 현재 위치로 인증하거나(서버가 좌표를 행정동으로 바꿔 저장하고 좌표는 버림) 목록에서 직접 고른다
export function useMyRegion() {
  const [region, setRegion] = useState<Region | null>(null);
  const [verified, setVerified] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [setting, setSetting] = useState(false);
  const [settingError, setSettingError] = useState<string | null>(null);
  const [radiusSaving, setRadiusSaving] = useState(false);
  const loadId = useRef(0);

  const apply = useCallback((result: MyRegion) => {
    setRegion(result.region);
    setVerified(result.verified !== false);
    setRadiusKm(result.radiusKm);
  }, []);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setLoading(true);
    setLoadError(null);
    try {
      const result = await regionService.getMyRegion();
      if (id === loadId.current) apply(result);
    } catch (e) {
      if (id === loadId.current) setLoadError(e instanceof Error ? e.message : '동네 정보를 불러오지 못했어요.');
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [apply]);

  // 탭은 다시 방문해도 남아 있으므로 위치정보 동의 철회 등 다른 화면에서
  // 변경된 동네를 확인하기 위해 화면에 돌아올 때마다 서버 상태를 갱신한다.
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // 위치정보 동의 → 기기 위치 권한 → 현재 위치 → 서버에 동네 저장 (서버가 판별해 위치 인증으로 저장)
  const setFromCurrentLocation = useCallback(async (): Promise<RegionSetResult> => {
    setSetting(true);
    setSettingError(null);
    try {
      if (!(await locationConsentStore.require())) {
        setSettingError('위치정보 이용에 동의하지 않으면 동네를 직접 선택해 주세요.');
        return 'manual';
      }
      // 동네 인증이라 오래된 위치 대신 지금 위치를 받는다
      const { latitude, longitude } = await getCurrentCoordinates();
      if (!locationConsentStore.isAgreed()) return 'failed';
      const result = await regionService.setMyRegion(latitude, longitude);
      // 앞서 시작한 동네 조회가 새로 저장한 정보를 덮어쓰지 않게 한다.
      loadId.current += 1;
      setLoading(false);
      setLoadError(null);
      apply(result);
      return 'done';
    } catch (e) {
      setSettingError(e instanceof Error ? e.message : '동네를 설정하지 못했어요.');
      // 권한 거부, 동네를 찾지 못한 위치(404), 국외(400)는 직접 선택으로
      const manual = e instanceof LocationUnavailableError
        || (e instanceof ApiError && (e.code === 'REGION_NOT_FOUND' || e.code === 'REGION_OUT_OF_RANGE'));
      return manual ? 'manual' : 'failed';
    } finally {
      setSetting(false);
    }
  }, [apply]);

  // 목록에서 고른 행정동으로 설정 (위치정보를 쓰지 않음)
  const setByCode = useCallback(async (code: string) => {
    setSetting(true);
    setSettingError(null);
    try {
      const result = await regionService.setMyRegionByCode(code);
      loadId.current += 1;
      setLoading(false);
      setLoadError(null);
      apply(result);
      return true;
    } catch (e) {
      setSettingError(e instanceof Error ? e.message : '동네를 설정하지 못했어요.');
      return false;
    } finally {
      setSetting(false);
    }
  }, [apply]);

  // 동네 범위(반경, km). 실패해도 화면 값은 이전 값으로 되돌린다
  const setRadius = useCallback(async (value: number) => {
    const previous = radiusKm;
    setRadiusKm(value);
    setRadiusSaving(true);
    try {
      apply(await regionService.setRadius(value));
      return true;
    } catch {
      setRadiusKm(previous);
      return false;
    } finally {
      setRadiusSaving(false);
    }
  }, [apply, radiusKm]);

  return {
    region, verified, radiusKm, loading, loadError, reload: load, setting, settingError,
    setFromCurrentLocation, setByCode, setRadius, radiusSaving,
  };
}
