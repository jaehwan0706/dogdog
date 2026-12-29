// app.json 을 기본으로 쓰고, 플랫폼별 설정만 여기서 덧붙인다.
// 지도는 WebView + 네이버 지도 JavaScript API 라서 네이티브 지도 플러그인이 없음 → Expo Go 로 실행 가능
// Client ID 는 git 에 올리지 않도록 frontend/.env 의 EXPO_PUBLIC_NAVER_MAP_CLIENT_ID 에서 읽는다. (.env.example 참고)
const fs = require('fs');
const path = require('path');
const { withInfoPlist } = require('expo/config-plugins');

if (!process.env.EXPO_PUBLIC_NAVER_MAP_CLIENT_ID) {
  console.warn(
    '[app.config] EXPO_PUBLIC_NAVER_MAP_CLIENT_ID 가 frontend/.env 에 없습니다. 지도 대신 안내 문구가 나옵니다. (.env.example 참고)',
  );
}

// 서버 주소가 빠진 채로 스토어 빌드가 만들어지면 앱이 가짜 로그인(mock)으로 동작하므로 EAS 빌드 서버에서는 멈춘다.
// 값은 expo.dev → 프로젝트 → Environment variables 에 넣는다 (docs/RELEASE.md 참고)
if (process.env.EAS_BUILD && !process.env.EXPO_PUBLIC_API_BASE_URL) {
  throw new Error('[app.config] EXPO_PUBLIC_API_BASE_URL 이 EAS 환경변수에 없습니다. expo.dev 의 Environment variables 에 서버 주소를 넣어 주세요.');
}

// 스토어 등록용 앱 ID. 스토어에 한 번 올리면 바꿀 수 없다.
const APP_ID = 'com.dangsanchaek.app';

// 디자인 이미지가 들어오면 assets/ 에 아래 이름으로 넣는다. 파일이 없으면 Expo 기본 이미지로 빌드된다.
//   assets/icon.png            1024x1024 앱 아이콘 (iOS 는 투명 배경 불가)
//   assets/adaptive-icon.png   1024x1024 Android 아이콘 전경 (가운데 약 66% 안에 로고)
//   assets/splash.png          시작 화면 로고 (가운데에 표시, 배경색은 아래 SPLASH_BACKGROUND)
const asset = (name) => {
  const file = path.join(__dirname, 'assets', name);
  return fs.existsSync(file) ? `./assets/${name}` : undefined;
};
const SPLASH_BACKGROUND = '#F5F7F5'; // theme colors.ivory
const ICON_BACKGROUND = '#F8F6F2'; // 마스코트 아이콘의 배경색 (iOS 아이콘과 동일)
const icon = asset('icon.png');
const adaptiveIcon = asset('adaptive-icon.png');
const splash = asset('splash.png');

// expo-task-manager 가 쓰지 않는 백그라운드 모드(fetch)까지 켠다. 쓰지 않는 모드는 App Store 심사에서 거절될 수 있어 위치만 남긴다
const withLocationBackgroundModeOnly = (config) => withInfoPlist(config, (mod) => {
  mod.modResults.UIBackgroundModes = ['location'];
  return mod;
});

// 안드로이드 푸시(FCM) 설정 파일. 저장소에 올리지 않고 EAS 의 파일 환경변수 GOOGLE_SERVICES_JSON 으로 넣는다 (docs/RELEASE.md).
// 없으면 푸시만 동작하지 않고 앱은 그대로 빌드된다
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
  ?? (fs.existsSync(path.join(__dirname, 'google-services.json')) ? './google-services.json' : undefined);

module.exports = ({ config }) => ({
  ...config,
  ...(icon ? { icon } : {}),
  ...(icon ? { web: { ...config.web, favicon: icon } } : {}),
  ios: {
    ...config.ios,
    bundleIdentifier: APP_ID,
    // 카카오·구글 로그인이 있으면 Apple 로그인도 함께 제공해야 한다 (App Store 심사 가이드라인 4.8)
    usesAppleSignIn: true,
    // HTTPS 외의 암호화를 쓰지 않아 수출 규정 면제 → 빌드마다 묻지 않게 한다
    config: { ...config.ios?.config, usesNonExemptEncryption: false },
  },
  android: {
    ...config.android,
    package: APP_ID,
    ...(googleServicesFile ? { googleServicesFile } : {}),
    ...(adaptiveIcon ? { adaptiveIcon: { foregroundImage: adaptiveIcon, backgroundColor: ICON_BACKGROUND } } : {}),
  },
  plugins: [
    ...(config.plugins ?? []),
    ...(splash ? [['expo-splash-screen', { image: splash, imageWidth: 200, resizeMode: 'contain', backgroundColor: SPLASH_BACKGROUND }]] : []),
    'expo-apple-authentication',
    // 산책·생일 알림(기기에 예약)과 댓글·모집 신청 푸시
    'expo-notifications',
    // 산책 결과 이미지 공유
    'expo-sharing',
    withLocationBackgroundModeOnly,
    [
      // 위치 권한 요청 (iOS/Android 공통). iOS 는 권한 팝업에 이 문구가 표시됨
      'expo-location',
      {
        locationWhenInUsePermission:
          '산책을 시작하면 종료할 때까지 화면을 꺼도 산책 경로를 기록하고, 내 주변 산책로와 시설을 보여주려면 위치 권한이 필요해요.',
        // 화면을 꺼도 이어지는 산책 기록. 앱을 보는 중에 시작하므로 '항상 허용'(iOS)·백그라운드 위치(Android) 권한은 필요 없다
        isIosBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
        isAndroidBackgroundLocationEnabled: false,
        // '항상 허용'과 동작 권한은 요청하지 않으므로 기본 문구도 넣지 않는다
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        motionUsagePermission: false,
        locationFullAccuracyPermission: false,
      },
    ],
    [
      // 사진 핀: 카메라 촬영 / 앨범에서 선택
      'expo-image-picker',
      {
        cameraPermission: '산책 중 사진을 찍어 지도에 사진 핀으로 남기려면 카메라 권한이 필요해요.',
        photosPermission: '앨범의 사진을 지도에 사진 핀으로 남기려면 사진 접근 권한이 필요해요.',
        microphonePermission: false,
      },
    ],
  ],
});
