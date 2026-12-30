# 댕산책 출시 체크리스트

코드에 키·비밀번호를 넣지 않는다. 서버 키는 운영 서버 환경 변수, 앱 공개 값은 EAS 환경 변수로만 넣는다.

## 1. 앱 기본 정보 (코드 반영됨)

- 앱 ID: `com.dangsanchaek.app` (iOS `bundleIdentifier`, Android `package` 동일). 스토어에 올린 뒤에는 바꿀 수 없다.
- 빌드: `frontend/eas.json` — `eas build --profile production --platform all`. 빌드 번호는 EAS 가 자동으로 올린다.
- 아이콘·시작 화면: 디자인 이미지를 `frontend/assets/` 에 넣으면 `app.config.js` 가 자동으로 사용한다.
  - `icon.png` 1024×1024 (iOS 는 투명 배경 불가)
  - `adaptive-icon.png` 1024×1024 Android 전경 (가운데 약 66% 안에 로고)
  - `splash.png` 시작 화면 로고
- EAS 환경 변수(production): `EXPO_PUBLIC_API_BASE_URL`(https 운영 서버), `EXPO_PUBLIC_NAVER_MAP_CLIENT_ID`

## 2. 로그인

- 소셜 로그인은 카카오·구글 + **iOS 에서만 Apple 로그인**을 제공한다. iOS 심사 기준 4.8 은 외부 소셜 로그인이 있으면
  Apple 로그인 등 개인정보 보호 로그인을 함께 요구하기 때문이다 (#28).
- Apple: 개발자 사이트에 App ID `com.dangsanchaek.app`(Sign In with Apple 켬)과 Sign in with Apple **키(.p8)**를 만든다.
  키는 탈퇴 시 애플 연결 해제(심사 기준 5.1.1(v))에 쓰며, .p8 파일은 저장소에 올리지 않는다.
- 구글: Google Cloud 콘솔 OAuth 동의 화면을 '테스트' → **'프로덕션'으로 게시**해야 일반 사용자가 로그인할 수 있다.
- 카카오·구글 콘솔에 운영 콜백 주소 등록: `{OAUTH_CALLBACK_BASE_URL}/auth/oauth/{kakao|google}/callback`

## 3. 약관

- 이용약관·개인정보처리방침·위치기반서비스 약관 문서와 앱 안 동의 화면은 팀원이 준비한다.
- 개인정보처리방침 주소는 구글 플레이·App Store 등록 화면에도 넣는다.
- 개인정보처리방침·계정 삭제 안내 본문은 `frontend/src/legal/` 에 있다 (#40). 앱은 설정 → 정보와 로그인 화면 문구에서
  앱 화면으로 열고, 웹은 아래 주소로 **로그인 없이** 열린다. 스토어·구글 OAuth 등록 화면에는 이 웹 주소를 넣는다.
  - 개인정보처리방침: `https://dogdog-frontend.vercel.app/privacy`
  - 계정 삭제 안내: `https://dogdog-frontend.vercel.app/account-deletion`
- 문서를 고치면 웹은 main 배포 즉시, 앱은 다음 빌드부터 바뀐다. 개인정보처리방침을 바꾸면 시행일과 제15조를 같이 고치고
  시행 7일 전부터 앱 공지로 알린다. 기능을 추가하면(알림·자체 결제·외부 AI 등) 수집 항목·위탁·국외 이전을 먼저 고친다.
- 처리방침에 "만 14세 이상만 가입"으로 적었으므로, 가입·약관 동의 화면에 "만 14세 이상입니다" 확인을 둔다 (팀원 작업).
- 케어 품앗이 면책 문구(`frontend/src/constants/legal.ts` 의 `CARE_SHARE_LIABILITY_TEXT`)는 팀이 최종 검토한다.
  글 작성·참여 신청 때 앱이 동의를 받고 서버가 확인한다 (`LIABILITY_AGREEMENT_REQUIRED`).

## 4. 배포 (꽁냥과 같은 방식)

- 서버: Render Blueprint (`render.yaml`, `backend/Dockerfile`) — `main` 브랜치에 머지되면 자동 배포 (웹 Vercel 도 main).
  무료 플랜은 15분 쉬면 잠들어 첫 요청이 느리고, 디스크가 유지되지 않아 업로드 사진이 재배포 때 사라진다.
- DB: Supabase(PostgreSQL). Render 무료 서버는 IPv6 직접 연결이 안 될 수 있어 Supabase 의 **Session pooler** 주소를 쓴다.
  `DB_URL=jdbc:postgresql://{pooler 호스트}:5432/postgres?sslmode=require`, `DB_USERNAME=postgres.{프로젝트 ref}`
- 웹: Vercel (`frontend/vercel.json`, Root Directory `frontend`). 환경 변수 `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_NAVER_MAP_CLIENT_ID`.
- 배포 후: 카카오·구글 콘솔에 `https://{서버}/auth/oauth/{kakao|google}/callback`, 네이버 지도에 Vercel 주소 등록.

## 5. 운영 서버 환경 변수

| 변수 | 내용 |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` (기본값이 local 이라 꼭 지정) |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Supabase PostgreSQL (Session pooler) |
| `JWT_SECRET` | 32바이트 이상 임의 문자열 |
| `ADMIN_EMAILS` | 관리자 이메일 |
| `OAUTH_CALLBACK_BASE_URL` | https 운영 서버 주소 |
| `OAUTH_ALLOWED_REDIRECTS` | `dangsanchaek://` |
| `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET` | 카카오 |
| `APP_OAUTH_WEB_GOOGLE_CLIENTID`, `APP_OAUTH_WEB_GOOGLE_CLIENTSECRET` | 구글 (스프링 규칙상 `-` 없이 붙여 쓴다) |
| `APPLE_CLIENT_IDS` | Apple 로그인 허용 Bundle ID: `com.dangsanchaek.app` |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Apple 개발자 Team ID, Sign in with Apple 키 ID, .p8 파일 내용 전체 (탈퇴 시 애플 연결 해제) |
| `KAKAO_ADMIN_KEY` | 카카오 어드민 키 (탈퇴 시 연결 끊기). 앱·저장소에 넣지 않는다 |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_NAME` | 지금은 쓰지 않는다. 앱에 이메일 인증을 다시 넣을 때 쓰며, 그때는 개인정보 처리방침에 메일 발송 위탁을 먼저 적는다 (#51) |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | 비밀번호 찾기 메일 발송 (Brevo 메일 API 키, Brevo 에서 확인한 보내는 주소). 둘 다 없으면 앱에 문의 안내만 나온다. 아래 순서를 마친 뒤 넣는다 |
| `EMAIL_VERIFICATION_REQUIRED` | 반드시 `false` (또는 만들지 않음). `true` 면 앱에서 이메일 가입이 막힌다 |
| `EXPO_ACCESS_TOKEN` | (선택) expo.dev 에서 'Enhanced Security for Push Notifications' 를 켰을 때만 넣는 푸시 발송 토큰 |
| `PUBLIC_DATA_SERVICE_KEY`, `TMAP_APP_KEY` | 날씨·미세먼지, 보행자 경로 |
| `PAYMENT_MODE` | 기본 `toss` 는 토스 키가 없으면 서버가 안 켜진다 |
| `APP_PAYMENT_ORDERS_ENABLED` | 만들지 않는다(기본: 주문·결제를 받지 않음). 자체 판매를 시작할 때만 `PAYMENT_MODE=toss` 와 토스 키를 먼저 넣고 `true` 로 바꾼다 (#92) |
| `SUPABASE_STORAGE_ENDPOINT`, `SUPABASE_STORAGE_REGION` | 업로드 사진 저장소 Supabase Storage 의 S3 Endpoint·Region (Project Settings → Storage → S3 Connection) |
| `SUPABASE_STORAGE_BUCKET` | `uploads` (비공개 버킷, 10MB, image/jpeg·png·webp·heic) |
| `SUPABASE_STORAGE_ACCESS_KEY`, `SUPABASE_STORAGE_SECRET_KEY` | 같은 화면 S3 Access Keys 에서 만든 키. 모든 버킷에 접근하는 강한 키라 Render 에만 넣는다 |

- 사진은 버킷이 있으면 Supabase Storage, 없으면(로컬·테스트) 서버 디스크(`STORAGE_LOCAL_DIR`)에 저장된다.
  어느 쪽이든 앱은 서버가 서명한 `/files/...` 주소로 사진을 받으므로 버킷을 공개할 필요가 없다 (#46).
- Render 디스크는 재배포·재시작 때 지워지므로, 운영에서는 반드시 버킷 값을 넣는다. Render 는 Starter 요금제(잠들지 않음).
- 공개 범위: 업로드하는 사진은 사진 핀(`photo-pins/`)과 반려견 프로필(`dog-profiles/`)뿐이고 둘 다 본인만 보므로 **비공개 버킷 하나**에
  폴더로 나눠 저장하고 1시간짜리 서명 주소로만 내려준다. 커뮤니티 글 사진 업로드 기능이 생기면 그때 공개 버킷을 따로 만든다.

### 비밀번호 찾기 메일 켜기

Render 무료 서버는 SMTP 포트(25·465·587)가 막혀 있어 Gmail SMTP(`MAIL_*`)로는 보낼 수 없다. HTTPS 로 보내는 Brevo 메일 API 를 쓴다.

1. Brevo 에 가입해 보내는 주소를 확인받고 API 키를 만든다. 키는 Render 에만 넣는다.
2. 개인정보 처리방침 제7조(위탁)와 제8조(국외 이전)에 메일 발송 업체를 적고, 시행 7일 전부터 앱 공지로 알린다.
3. 시행일이 되면 Render 에 `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` 을 넣는다. 앱을 새로 낼 필요는 없다.
4. 이메일로 가입한 시험 계정으로 코드가 오는지, 새 비밀번호로 로그인되는지 확인한다.

### 계정·사진 보호 (#92) 배포 뒤 할 일

1. 관리자 계정으로 설정 → 운영 관리 → 사용 현황 → **사진 속 숨은 정보**에서 '사진 확인하기'를 누르고, 있으면 '숨은 정보 지우기'를 누른다.
   사진 모습은 그대로지만 지운 정보는 되돌릴 수 없다.
2. 카카오·구글 로그인을 새 앱과 1.1.0 앱에서 한 번씩 확인한다.
3. 1.1.0 이하 사용자가 충분히 줄면 확인값(`challenge`) 없는 소셜 로그인을 서버에서 막는다. 그 전까지 예전 앱의 로그인은 예전 방식 그대로다.

### 서버 디스크에 남은 사진 옮기기 (버킷 값을 넣기 전에 한 번)

Render 에서 환경변수를 저장하거나 새로 배포하는 순간 예전 디스크가 사라진다. 남은 사진이 있으면 **먼저** 옮긴다.

1. Render → 서비스 → **Shell** 에서 `find / -type d -name photo-pins 2>/dev/null` 로 업로드 폴더를 찾고(보통 `/data/uploads`) `ls` 로 사진이 있는지 본다.
   없으면(이미 재배포됨) 옮길 것이 없고, 예전 사진은 되살릴 수 없다.
2. 있으면 Render → **Connect → SSH** 의 주소로 내 컴퓨터에서 받는다: `scp -s -r {SSH 주소}:{업로드 폴더} ./uploads`
3. Supabase → Storage → `uploads` 버킷에 받은 `photo-pins`, `dog-profiles` 폴더를 **폴더째 끌어다 놓는다** (폴더·파일 이름을 바꾸지 않는다).
4. 그다음 Render 에 `SUPABASE_STORAGE_*` 를 넣고 배포한다. DB 에는 `photo-pins/파일이름` 만 있어 DB 는 고칠 것이 없다.

## 6. 앱 빌드 (EAS) · TestFlight

EAS 프로젝트는 팀 계정 `jaehwanboks-team` 에 있다 (`frontend/app.json` 의 `owner`, `extra.eas.projectId`).

1. **빌드 환경변수** — expo.dev → 프로젝트 → Environment variables 에 `production`(·`preview`) 환경으로 넣는다.
   `.env` 는 저장소에 없으므로 EAS 빌드 서버에는 이 값만 들어간다.

   | 변수 | 내용 |
   |---|---|
   | `EXPO_PUBLIC_API_BASE_URL` | 운영 서버 주소 (예: `https://dangsanchaek-api.onrender.com`). 없으면 빌드가 멈춘다 |
   | `EXPO_PUBLIC_NAVER_MAP_CLIENT_ID` | 네이버 지도 Client ID. 앱 안 지도는 `https://dogdog-frontend.vercel.app` 출처로 열리므로 NCP Web 서비스 URL 에 이 주소가 등록돼 있어야 한다 (`http://localhost` 는 TestFlight 빌드에서 인증 실패, #34) |

2. **iOS 빌드** — `frontend` 폴더에서 `npx eas-cli@latest build -p ios --profile production`.
   Apple ID 로그인은 본인이 직접 입력하고, 인증서·프로비저닝 프로필은 EAS 가 만들게 둔다 (Sign In with Apple 기능도 자동으로 켜진다).
3. **TestFlight 업로드** — `npx eas-cli@latest submit -p ios --latest`. App Store Connect 에 `com.dangsanchaek.app` 앱이 먼저 있어야 한다.
4. **확인** — TestFlight 로 설치해 Apple·카카오·구글·이메일 로그인, 지도, 산책 기록, 사진 핀, 탈퇴를 확인한다.

## 7. 앱 버전 올리기

- 사용자에게 보이는 앱 버전은 `frontend/app.json` 의 `"version"` 한 곳에서 정한다 (`package.json` 의 version 도 같이 맞춘다).
  빌드 번호(iOS buildNumber·Android versionCode)는 EAS 가 빌드할 때마다 자동으로 올린다 (`eas.json` 의 `autoIncrement`).
- App Store Connect 의 버전 번호와 빌드 안의 앱 버전이 **글자 그대로 같아야** 그 빌드를 선택할 수 있다 (예: 둘 다 `1.0.0`).
  한 번 출시한 버전 번호로는 다시 올릴 수 없으니, 스토어에 낼 때마다 번호를 올린다.
- 번호 규칙 (주.부.수):
  - 버그 수정·작은 개선 → 세 번째 자리 (`1.0.0` → `1.0.1`)
  - 새 기능 추가 → 두 번째 자리 (`1.0.1` → `1.1.0`)
  - 앱이 크게 바뀔 때(전체 개편 등) → 첫 번째 자리 (`1.1.0` → `2.0.0`)
- `app.json` 의 `ios.buildNumber`·`android.versionCode` 는 참고용이다. 실제 번호는 EAS 가 올린다 (`appVersionSource: remote`).
- 순서: 버전 올리는 이슈·PR(`chore: 버전 1.0.1` 등) → develop → main 승격 → EAS 빌드 → 스토어에 같은 번호로 새 버전 → 심사 제출

## 8. 푸시 알림·백그라운드 산책 기록 준비 (#89)

푸시 키는 저장소·서버에 넣지 않고 EAS 에만 넣는다. 준비 전에도 앱은 빌드되고, 알림 설정을 켤 때만 안내가 나온다.

1. **안드로이드 (Firebase)**
   - Firebase 콘솔에서 프로젝트를 만들고 안드로이드 앱 `com.dangsanchaek.app` 을 등록해 `google-services.json` 을 받는다.
   - expo.dev → Environment variables 에 **파일** 변수 `GOOGLE_SERVICES_JSON` 으로 올린다 (`production`, 필요하면 `preview`). `app.config.js` 가 빌드할 때 읽는다.
   - Firebase → 프로젝트 설정 → 서비스 계정에서 만든 키(JSON)를 `npx eas-cli@latest credentials -p android` → Google Service Account → FCM V1 로 등록한다.
2. **iOS (APNs)** — `npx eas-cli@latest credentials -p ios` → Push Notifications 에서 키를 만들게 둔다. 푸시 권한이 새로 들어가므로 다음 빌드에서 프로비저닝 프로필을 다시 만든다.
3. 네이티브 설정이 바뀌어 **새 EAS 빌드가 필요**하다. 이미 설치된 앱에는 적용되지 않는다. 서버를 먼저 배포한 뒤 앱을 낸다.

### 실제 기기에서 확인할 것 (웹 미리보기·Expo Go 로는 확인할 수 없음)

- 산책을 시작하고 화면을 끈 채 10분 이상 걷기: 경로·거리가 이어지는지, iOS 위치 표시와 안드로이드 '산책을 기록하고 있어요' 알림이 보이는지
- 산책 종료·취소·로그아웃·위치 동의 철회 뒤 위치 표시와 알림이 바로 사라지는지
- 산책 중 앱을 강제로 닫고 다시 열어 이어서 기록하기, 비행기 모드로 걷다가 통신을 켜기, 배터리 사용량
- 댓글·답글·참여 신청 푸시 받기, 눌러서 글 열기(앱이 꺼져 있을 때 포함), 로그아웃 뒤 오지 않는지
- 산책 결과 이미지 공유: 이미지에 지도가 없고 출발·도착 주변 경로가 빠졌는지

### 스토어에 적을 것

- **개인정보처리방침 시행일**: 문서의 시행일 7일 전까지 앱 공지로 알린다. 일정이 바뀌면 `privacyPolicy.ts` 의 시행일과 제15조를 함께 고친다.
- **App Store → 앱이 수집하는 개인정보**: 기존 항목에 기기 ID(푸시 토큰, 앱 기능), 기타 사용자 콘텐츠(건강 기록 메모, 앱 기능), 제품 상호 작용(이용 날짜, 분석), 비정상 종료 데이터(앱 오류, 앱 기능)를 더한다.
  정확한 위치는 앱 기능. 이용 날짜와 푸시 토큰은 계정에 연결되고, 앱 오류는 연결되지 않는다. 추적에는 쓰지 않는다.
- **App Store 심사 메모**: 산책을 시작해야만 백그라운드 위치를 쓰고 종료하면 멈춘다는 설명과, 시작 방법(홈 → 산책 시작하기)을 적는다.
- **Play → 데이터 보안**: 정확한 위치, 기기 또는 기타 ID, 앱 상호작용, 비정상 종료 로그·진단, 기타 사용자 제작 콘텐츠를 같은 내용으로 고친다.
- **Play → 포그라운드 서비스 권한 선언**: `FOREGROUND_SERVICE_LOCATION`, 용도는 사용자가 시작한 위치 기록(산책 경로). 산책 시작 → 화면 끄기 → 알림 → 종료를 보여 주는 영상이 필요하다.
  '항상 허용' 위치 권한(`ACCESS_BACKGROUND_LOCATION`)은 쓰지 않는다.

### 배포 뒤 확인

- 마이페이지 → 설정 → 관리자 → **사용 현황**: 가입 → 반려견 등록 → 첫 산책 완료 → 7~13일 뒤 재방문과 앱 오류. 재방문은 가입 후 14일이 지난 회원부터 보인다.
- 여기의 오류는 자바스크립트 오류만이다. 네이티브 코드에서 앱이 꺼진 기록은 App Store Connect·Play Console 에서 본다.

## 친화시설 정보 관리

- 원본: 공공데이터포털 [한국문화정보원 반려동물 동반 가능 문화시설](https://www.data.go.kr/data/15111389/fileData.do). 서버에 든 파일은 `20250324` 자(7만 650행)이고, 2026-12-30 에 확인했을 때도 이 파일이 최신이었다.
- 앱에 넣은 67,839곳 중 54,841곳(약 81%)은 2022년 11월 기준이다. 그래서 상세 화면에 기준 시기와 방문 전 확인 문구를 보여 준다.
- **신고 처리**: 운영 관리 → 신고·게시글 관리에서 '시설' 신고를 확인하고, 폐업이 맞으면 **숨김**을 누른다. 잘못 숨겼으면 '조치 완료'에서 **다시 보이기**를 누른다.
- **분기에 한 번** 위 주소에서 파일 이름의 날짜가 `20250324` 보다 새것인지 본다. '수시(1회성 데이터)'로 등록돼 있어 새 파일이 없을 수 있다.
- 새 파일로 바꿀 때 테이블을 그냥 비우면 **회원의 즐겨찾기와 숨김 처리도 함께 지워진다**. 이름과 위치로 기존 시설을 찾아 고치는 작업을 먼저 만들어야 한다.
