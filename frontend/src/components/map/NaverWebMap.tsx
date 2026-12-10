import { useEffect, useRef, useState, type ComponentProps, type ComponentType, type Ref } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '../../theme';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  CLIENT_ID,
  ERROR_MESSAGES,
  MapErrorView,
  parseMapMessage,
  type MapError,
  type MapViewport,
  type NaverWebMapProps,
} from './naverMapCommon';
import { buildNaverMapHtml } from './naverMapHtml';

// 앱(iOS/Android)용. 웹에서는 NaverWebMap.web.tsx 가 대신 쓰임 (react-native-webview 가 웹 미지원)

// 지도 HTML 을 이 주소에서 온 페이지로 띄운다 (실제로 이 사이트를 불러오지는 않고 이름만 빌려 쓴다).
// 네이버 콘솔 "Web 서비스 URL" 에 이 주소를 등록해야 인증이 통과됨.
// http://localhost 는 정식 빌드(TestFlight)에서 인증이 실패해(#34), 등록된 https 웹 주소를 쓴다.
const BASE_URL = 'https://dogdog-frontend.vercel.app';

// react-native-webview 14 의 공용 타입은 WebView 를 ref 없는 함수 컴포넌트로 선언해 둠
// (iOS/Android 실제 구현은 forwardRef 라 ref 가 동작함) → 쓰는 메서드만 ref 타입으로 직접 정의
type WebViewHandle = { injectJavaScript: (script: string) => void };
const WebView = RNWebView as ComponentType<ComponentProps<typeof RNWebView> & { ref?: Ref<WebViewHandle> }>;

export function NaverWebMap({ initialCamera, myLocation, follow, onUserGesture, photoPins, compactPhotoPins, onPhotoPinPress, route, showRouteEndpoints, routeSpeedSegments, fitRoute = false, guide, facilities, onFacilityPress, onCameraIdle, moveTo, style, errorFallback }: NaverWebMapProps) {
  const webViewRef = useRef<WebViewHandle>(null);
  // 처음 한 번만 만들기 (다시 만들면 WebView 가 새로고침됨)
  const [html] = useState(() => buildNaverMapHtml(CLIENT_ID, initialCamera));
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<MapError | null>(CLIENT_ID ? null : 'missingClientId');

  // 지도 준비가 끝난 뒤 내 위치·따라가기 상태가 바뀌면 지도에 전달
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const message = myLocation ? { type: 'location', ...myLocation, follow } : { type: 'location', latitude: null, longitude: null };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, myLocation, follow]);

  // 사진 핀 목록이 바뀌면 지도에 다시 그림
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const message = { type: 'photoPins', pins: photoPins ?? [], compact: compactPhotoPins };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, photoPins, compactPhotoPins]);

  // 산책 경로가 바뀌면 경로선을 다시 그림 (좌표는 [위도, 경도] 배열로 줄여서 보냄)
  useEffect(() => {
    if (!isReady || !route) {
      return;
    }
    const message = {
      type: 'route',
      path: route.map((p) => [p.latitude, p.longitude]),
      fit: fitRoute,
      showEndpoints: showRouteEndpoints,
      speedSegments: routeSpeedSegments ?? [],
    };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, route, fitRoute, showRouteEndpoints, routeSpeedSegments]);

  // 코스 안내선
  useEffect(() => {
    if (!isReady || !guide) {
      return;
    }
    const message = { type: 'guide', path: guide.map((p) => [p.latitude, p.longitude]) };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, guide]);

  // 친화시설 마커 (필요한 값만 보냄)
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const message = {
      type: 'facilities',
      facilities: (facilities ?? []).map(({ id, latitude, longitude, category }) => ({ id, latitude, longitude, category })),
    };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, facilities]);

  // 지정한 위치로 지도 이동
  useEffect(() => {
    if (!isReady || !moveTo) {
      return;
    }
    const message = { type: 'moveTo', ...moveTo };
    webViewRef.current?.injectJavaScript(
      `window.__fromApp && window.__fromApp(${JSON.stringify(message)}); true;`,
    );
  }, [isReady, moveTo]);

  const handleMessage = (event: WebViewMessageEvent) => {
    const message = parseMapMessage(event.nativeEvent.data);
    switch (message?.type) {
      case 'ready':
        setIsReady(true);
        break;
      case 'userGesture':
        onUserGesture?.();
        break;
      case 'photoPinPress':
        onPhotoPinPress?.((message as { id: number }).id);
        break;
      case 'facilityPress':
        onFacilityPress?.((message as { id: number }).id);
        break;
      case 'cameraIdle':
        onCameraIdle?.(message as unknown as MapViewport);
        break;
      case 'authFailure':
      case 'loadError':
        setError(message.type);
        break;
    }
  };

  if (error === 'missingClientId') {
    return errorFallback ?? <MapErrorView style={style} message={ERROR_MESSAGES[error]} />;
  }

  return (
    <View style={style}>
      <WebView
        ref={webViewRef}
        style={styles.webView}
        source={{ html, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        onMessage={handleMessage}
        onError={() => setError('loadError')}
        // 지도 자체가 스크롤·줌을 처리하므로 WebView 의 스크롤/튕김은 끔
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
      />
      {!isReady && !error && <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ivorySoft }]}><ActivityIndicator color={colors.orange} /></View>}
      {error && (errorFallback ?? <MapErrorView style={StyleSheet.absoluteFill} message={ERROR_MESSAGES[error]} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  webView: { flex: 1 },
});
