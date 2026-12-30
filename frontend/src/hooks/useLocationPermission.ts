import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { locationConsentStore, useLocationConsent } from '../store/locationConsentStore';

// granted: 동의 + 기기 권한 허용 / denied: 동의하지 않았거나 권한 거부(다시 물어볼 수 있음)
// blocked: 기기 권한을 다시 물어볼 수 없음(설정에서만 변경) / checking: 아직 확인 중
export type LocationPermissionStatus =
  | 'checking'
  | 'granted'
  | 'denied'
  | 'blocked';

// expo-location 응답을 앱에서 쓰는 상태로 변환 (iOS/Android 공통)
// - Android "다시 묻지 않음", iOS 한 번 거부한 경우 → canAskAgain 이 false
function toStatus(
  response: Location.LocationPermissionResponse,
): LocationPermissionStatus {
  if (response.granted) {
    return 'granted';
  }
  return response.canAskAgain ? 'denied' : 'blocked';
}

// 이 계정의 위치정보 동의(서버) → 기기 위치 권한 순서로 확인한다. 기기 권한이 이미 있어도 동의가 없으면 위치를 쓰지 않는다
// askOnce: 화면에 들어올 때 자동으로 묻되, 전에 거절한 계정에는 다시 묻지 않는다 (request 버튼을 누르면 묻는다)
export function useLocationPermission({ askOnce = false } = {}) {
  const [status, setStatus] = useState<LocationPermissionStatus>('checking');
  const consentStatus = useLocationConsent().status;
  // 요청 진행 중에 버튼을 연타해도 동의 화면/시스템 팝업이 겹치지 않도록 막음
  const isRequesting = useRef(false);

  const ask = useCallback(async (auto: boolean) => {
    if (isRequesting.current) {
      return;
    }
    isRequesting.current = true;
    try {
      if (!(await locationConsentStore.require({ auto }))) {
        setStatus('denied');
        return;
      }
      // 이미 허용됐거나 다시 물어볼 수 없으면 팝업 없이 상태만 반영
      const current = await Location.getForegroundPermissionsAsync();
      if (current.granted || !current.canAskAgain) {
        setStatus(toStatus(current));
        return;
      }
      // 왜 필요한지는 동의 화면에서 이미 설명했으므로 바로 시스템 팝업을 띄운다.
      // Android 12+ 에서는 FINE + COARSE 를 함께 요청해 "정확한 위치" 선택지가 나옴 (expo-location 이 처리)
      const result = await Location.requestForegroundPermissionsAsync();
      setStatus(toStatus(result));
    } finally {
      isRequesting.current = false;
    }
  }, []);

  const request = useCallback(() => ask(false), [ask]);

  useEffect(() => {
    ask(askOnce);
  }, [ask, askOnce]);

  // 팝업 없이 지금 상태만 다시 확인 (설정에서 권한을 바꾸고 돌아온 경우, 다른 화면에서 동의한 경우)
  const recheck = useCallback(async () => {
    if (isRequesting.current || !locationConsentStore.isAgreed()) {
      return;
    }
    const current = await Location.getForegroundPermissionsAsync();
    if (locationConsentStore.isAgreed()) {
      setStatus(toStatus(current));
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        recheck();
      }
    });
    return () => subscription.remove();
  }, [recheck]);

  // 동의를 철회하면 열려 있던 지도도 바로 위치를 멈춘다
  useEffect(() => {
    if (consentStatus === 'notAgreed') {
      setStatus('denied');
    } else if (consentStatus === 'agreed') {
      recheck();
    }
  }, [consentStatus, recheck]);

  return { status: consentStatus !== 'agreed' && status === 'granted' ? 'denied' : status, request };
}
