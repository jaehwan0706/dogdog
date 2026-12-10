import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { locationConsentStore, useLocationConsent } from '../store/locationConsentStore';

export type ApproxLocation = { latitude: number; longitude: number };
// unknown: 확인 중 / granted: 위치 받음(또는 받는 중) / denied: 권한 없음 / error: 위치를 못 받음
export type ApproxLocationStatus = 'unknown' | 'granted' | 'denied' | 'error';

// 최근 10분 안에 받은 위치가 있으면 그대로 쓴다 (날씨는 5km 격자라 정확한 위치가 필요 없음)
const MAX_AGE_MS = 10 * 60 * 1000;

// 날씨·추천처럼 대략적인 위치만 필요한 화면용. 지도와 달리 권한 안내 팝업을 먼저 띄우지 않고,
// 이 계정이 위치정보에 동의했고 기기 권한도 허용된 경우에만 조용히 위치를 받는다. 그 전이면 request() 로 동의 화면·시스템 팝업을 띄운다.
export function useApproxLocation(precise = false) {
  const [status, setStatus] = useState<ApproxLocationStatus>('unknown');
  const [location, setLocation] = useState<ApproxLocation | null>(null);

  const consentStatus = useLocationConsent().status;

  const locate = useCallback(async () => {
    if (!locationConsentStore.isAgreed()) {
      setLocation(null);
      setStatus('denied');
      return;
    }
    try {
      const coords = Platform.OS === 'web'
        ? await new Promise<ApproxLocation>((resolve, reject) => navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
            reject,
            { enableHighAccuracy: precise, maximumAge: precise ? 0 : MAX_AGE_MS, timeout: 15_000 },
          ))
        : ((await Location.getLastKnownPositionAsync({ maxAge: precise ? 60_000 : MAX_AGE_MS }).catch(() => null))
          ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))).coords;
      // 위치를 기다리는 동안 동의를 철회했거나 로그아웃했으면 버린다
      if (!locationConsentStore.isAgreed()) return;
      // 약 100m 단위로 반올림해서 넘긴다 (같은 동네면 같은 값 → 화면이 불필요하게 다시 불러오지 않음)
      setLocation({
        latitude: precise ? coords.latitude : Math.round(coords.latitude * 1000) / 1000,
        longitude: precise ? coords.longitude : Math.round(coords.longitude * 1000) / 1000,
      });
      setStatus('granted');
    } catch (error) {
      console.warn('[useApproxLocation] 위치를 받을 수 없습니다.', error);
      setLocation(null);
      const denied = Platform.OS === 'web' && typeof error === 'object' && error !== null && 'code' in error && error.code === 1;
      setStatus(denied ? 'denied' : 'error');
    }
  }, [precise]);

  useEffect(() => {
    if (consentStatus === 'unknown') {
      locationConsentStore.load().catch(() => setStatus('denied'));
      return;
    }
    if (consentStatus === 'notAgreed') {
      setLocation(null);
      setStatus('denied');
      return;
    }
    Location.getForegroundPermissionsAsync()
      .then((permission) => {
        if (permission.granted) return locate();
        setLocation(null);
        setStatus('denied');
      })
      .catch(() => {
        setLocation(null);
        setStatus('denied');
      });
  }, [consentStatus, locate]);

  const request = useCallback(async () => {
    if (!(await locationConsentStore.require())) return;
    // 웹에서는 실제 위치 조회가 권한 팝업도 처리한다. Permissions API가
    // 없는 브라우저나 Expo 웹 권한 응답이 실패해도 위치 조회를 할 수 있다.
    if (Platform.OS === 'web') {
      await locate();
      return;
    }
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.granted) {
      await locate();
    } else {
      setLocation(null);
      setStatus('denied');
    }
  }, [locate]);

  return { status, location, request, refresh: locate };
}
