// 앱(WebView)·웹(iframe) 지도 컴포넌트가 함께 쓰는 설정·타입·안내 화면
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Coordinate } from '../../hooks/useCurrentLocation';
import { colors, spacing, typography } from '../../theme';
import type { RouteSpeedSegment } from '../../utils/walkRouteSpeed';
import type { MapCamera } from './naverMapHtml';

// .env 의 EXPO_PUBLIC_ 값은 빌드 때 JS 번들에 들어감 (웹 지도 키는 원래 공개되는 값이고, 네이버 콘솔의 URL 제한으로 보호)
// 빌드 환경변수에 붙여넣을 때 섞인 앞뒤 공백·줄바꿈은 다른 키로 인식돼 인증이 실패하므로 지운다 (#34)
export const CLIENT_ID = (process.env.EXPO_PUBLIC_NAVER_MAP_CLIENT_ID ?? '').trim();

export type MapError = 'missingClientId' | 'authFailure' | 'loadError';

export const ERROR_MESSAGES: Record<MapError, string> = {
  missingClientId: 'frontend/.env 에 EXPO_PUBLIC_NAVER_MAP_CLIENT_ID 가 없어요. (.env.example 참고)',
  authFailure: '네이버 지도 인증에 실패했어요. Client ID 와 네이버 콘솔의 Web 서비스 URL 등록을 확인해 주세요.',
  loadError: '지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.',
};

export type NaverWebMapProps = {
  initialCamera: MapCamera;
  // 표시할 내 위치 (없으면 표시 안 함)
  myLocation: Coordinate | null;
  // true 면 내 위치가 바뀔 때마다 지도가 따라감
  follow: boolean;
  // 사용자가 지도를 직접 끌었을 때
  onUserGesture?: () => void;
  // 지도에 썸네일로 표시할 사진 핀
  photoPins?: MapPhotoPin[];
  compactPhotoPins?: boolean;
  onPhotoPinPress?: (pinId: number) => void;
  // 산책 경로선 (좌표 순서대로 이음)
  route?: MapLatLng[];
  // 완료한 산책의 출발·도착 마커와 구간 속도 색상
  showRouteEndpoints?: boolean;
  routeSpeedSegments?: RouteSpeedSegment[];
  // true 면 경로가 바뀔 때 경로 전체가 보이도록 화면을 맞춤 (산책 결과 화면용)
  fitRoute?: boolean;
  // 따라 걸을 코스 안내선 (산책 경로선 아래에 점선으로)
  guide?: MapLatLng[];
  // 친화시설 마커
  facilities?: MapFacility[];
  onFacilityPress?: (facilityId: number) => void;
  // 지도 이동·확대가 끝날 때마다 보이는 범위 (처음 그려졌을 때도 한 번)
  onCameraIdle?: (viewport: MapViewport) => void;
  // 이 값(객체)이 바뀌면 지도를 그 위치로 옮김 (검색 결과 선택 등)
  moveTo?: MapMoveTo | null;
  style?: StyleProp<ViewStyle>;
  errorFallback?: ReactNode;
};

export type MapLatLng = { latitude: number; longitude: number };

export type MapPhotoPin = { id: number; latitude: number; longitude: number; imageUrl: string };

// category: FacilityCategory 값 (마커 그림·색 결정)
export type MapFacility = { id: number; latitude: number; longitude: number; category: string };

export type MapViewport = { swLat: number; swLng: number; neLat: number; neLng: number; zoom: number };

export type MapMoveTo = { latitude: number; longitude: number; zoom?: number };

// 지도 페이지가 보낸 메시지(JSON 문자열) 해석. 모르는 형식이면 null
export function parseMapMessage(data: unknown): { type?: string } | null {
  if (typeof data !== 'string') {
    return null;
  }
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

export function MapErrorView({ message, style }: { message: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.error, style]}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  error: { alignItems: 'center', backgroundColor: colors.ivorySoft, justifyContent: 'center', padding: spacing.lg },
  errorText: { color: colors.inkSoft, textAlign: 'center', ...typography.body },
});
