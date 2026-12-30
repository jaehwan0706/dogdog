# 댕산책 백엔드 (Spring Boot 4.1 / Java 21 / PostgreSQL 16)

인증(이메일·카카오·구글·네이버·Apple) · 반려견 · 커뮤니티(게시글/댓글/좋아요/친구모집/품앗이) · 애완용품 마켓(상품/장바구니/주문·결제) API.

## 1. 실행

### PostgreSQL로 실행 (기본, `local` 프로필)
운영 DB 는 Supabase(PostgreSQL)다. 로컬도 PostgreSQL 을 쓴다 (MySQL 에서 바뀜: 예전 로컬 MySQL DB 는 더 이상 쓰지 않는다).
1. 로컬 PostgreSQL 띄우기 (Docker Desktop 필요): `cd backend && docker compose up -d`
   - Docker 를 안 쓰면 Supabase 에 개발용 프로젝트를 하나 만들어 그 주소를 써도 된다.
2. `src/main/resources/application-local.yml.example` 을 `application-local.yml` 로 복사 (git 에 안 올라감).
   이미 있는 `application-local.yml` 은 `spring.datasource` 의 url·username·password·driver-class-name 4줄만 예시처럼 바꾼다.
3. 실행
   ```bash
   cd backend
   ./gradlew bootRun        # Windows: .\gradlew.bat bootRun
   ```
4. 기동 시 Flyway가 `db/migration/V1__init_schema.sql` 로 테이블을 만들고, `db/seed` 의 샘플 상품 8개를 넣습니다.

### DB 없이 바로 실행 (H2 메모리 DB·PostgreSQL 모드, 재시작하면 데이터 초기화)
```bash
./gradlew bootTestRun --args="--spring.profiles.active=test --app.admin.emails=admin@dangsanchaek.dev"
```

### 자동 테스트
```bash
./gradlew test     # 결과 리포트: build/reports/tests/test/index.html
```

## 2. Postman 으로 확인하기
1. Postman → **Import** → `backend/postman/dangsanchaek.postman_collection.json`
2. 서버 실행 (위 1번)
3. 컬렉션 우클릭 → **Run collection** → Run  
   → 63개 요청 / 82개 검증이 순서대로 실행되고, 토큰·ID 는 컬렉션 변수에 자동 저장됩니다.
4. 개별 요청을 직접 눌러볼 때는 **폴더 순서(1→5) 대로** 실행하세요. (앞 요청이 토큰/ID 를 저장)
5. 포트가 다르면 컬렉션 Variables 의 `baseUrl` 을 수정하세요.

CLI 로 돌리고 싶으면: `npx newman run postman/dangsanchaek.postman_collection.json`

### 로컬 테스트용 장치 (운영에선 꺼야 함)
| 설정 | 로컬 값 | 의미 |
|---|---|---|
| `app.oauth.mock-enabled` | `true` | 소셜 토큰 대신 `mock:{소셜ID}:{이메일}` 허용 → 카카오/구글/네이버/Apple 키 없이 테스트 |
| `app.payment.mode` | `mock` | 토스 호출 없이 결제 승인 (`paymentKey` 가 `fail` 로 시작하면 실패) |
| `app.payment.orders-enabled` | 없음(`false`) | `true` 여야 주문·결제를 받음. 로컬에서 시험하려면 환경변수 `APP_PAYMENT_ORDERS_ENABLED=true` |
| `app.admin.emails` | `admin@dangsanchaek.dev` | 이 이메일로 가입하면 ADMIN (상품·주문·신고·회원 관리). 앱 마이페이지에 관리자 메뉴가 보임 |

## 3. 인증 방식

### 소셜 로그인 (서버 웹 로그인)
앱이 브라우저로 소셜 로그인 창을 열고, 서버가 콜백을 받아 로그인을 끝낸 뒤 1회용 `ticket` 을 붙여 앱으로 돌려보냅니다.
1. 앱 → 🔓 `GET /auth/oauth/{kakao|naver|google}/start?redirect={앱 주소}&challenge={확인값의 SHA-256, 16진수}` → 소셜 로그인 화면
2. 소셜 서비스 → 🔓 `GET /auth/oauth/{provider}/callback?code=&state=` → `{앱 주소}?ticket=...` (취소·실패 시 `?error=CANCELLED` 등)
3. 앱 → 🔓 `POST /auth/oauth/exchange {ticket, verifier}` → 로그인 응답 (ticket 은 60초, 1회용. `challenge` 로 시작했으면 원본 `verifier` 가 맞아야 함. 1.1.0 이하 앱은 둘 다 보내지 않음)

- 앱 주소는 `app.oauth.web.allowed-redirects` 에 있어야 합니다 (다른 사이트로 결과가 새지 않도록).
- 키가 비어 있고 `app.oauth.mock-enabled=true` 면 소셜 화면 없이 `dev-{provider}` 계정으로 바로 로그인됩니다 (로컬 테스트용).
- state·ticket 은 서버 메모리에 둡니다. 서버를 여러 대로 늘리면 공용 저장소로 옮겨야 합니다.

**카카오 설정** (Kakao Developers)
1. 애플리케이션을 만들고 **REST API 키**를 `application-local.yml` 의 `app.oauth.web.kakao.client-id` 에 넣습니다 (운영: `KAKAO_REST_API_KEY`).
2. 카카오 로그인을 활성화하고 Redirect URI 에 `{callback-base-url}/auth/oauth/kakao/callback` 을 등록합니다. 로컬은 `http://localhost:8090/auth/oauth/kakao/callback`.
3. 동의 항목에서 닉네임·프로필 사진(필요하면 이메일)을 설정합니다. 클라이언트 시크릿을 켰다면 `client-secret` 에도 넣습니다.
4. 휴대폰(Expo Go)으로 시험할 때는 휴대폰이 서버에 접속할 수 있어야 하므로 `callback-base-url` 과 앱 `.env` 의 서버 주소를 PC 의 IP(예: `http://192.168.0.10:8090`)로 바꾸고, 그 주소의 콜백도 카카오에 등록합니다.

**구글 설정** (Google Cloud Console)
1. 프로젝트를 만들고 **API 및 서비스 → OAuth 동의 화면**을 설정합니다 (외부, 범위는 기본 `openid`·`email`·`profile`). 게시 전 "테스트" 상태에서는 테스트 사용자로 추가한 구글 계정만 로그인할 수 있습니다.
2. **사용자 인증 정보 → OAuth 클라이언트 ID 만들기 → 웹 애플리케이션**을 고르고, 승인된 리디렉션 URI 에 `{callback-base-url}/auth/oauth/google/callback` 을 등록합니다. 로컬은 `http://localhost:8090/auth/oauth/google/callback`.
3. 발급된 클라이언트 ID·클라이언트 보안 비밀번호를 `application-local.yml` 의 `app.oauth.web.google.client-id`, `client-secret` 에 넣습니다 (운영: 환경 변수 `APP_OAUTH_WEB_GOOGLE_CLIENTID`, `APP_OAUTH_WEB_GOOGLE_CLIENTSECRET` — 스프링 규칙상 `-` 없이 붙여 씀). 둘 다 있어야 구글 로그인이 켜지고, 이 클라이언트 ID 로 발급된 ID 토큰은 서버가 자동으로 허용합니다.
4. 구글은 리디렉션 URI 에 사설 IP(`192.168.x.x`)를 허용하지 않으므로, 휴대폰 시험은 `localhost` 대신 도메인(배포 서버나 터널 주소)이 필요합니다.

앱 로그인 화면에는 카카오·구글이 있고, **iOS 에서만 Apple 로그인**이 추가로 보입니다. 서버의 네이버 검증 코드는 남아 있지만 쓰지 않습니다.

#### 애플 (iOS 앱 전용)
웹 로그인 창을 쓰지 않고, 앱이 `expo-apple-authentication` 으로 받은 identity token 을 `POST /auth/social/apple` 로 보냅니다.
1. Apple 개발자 사이트 → Identifiers 에서 App ID `com.dangsanchaek.app` 을 만들고 **Sign In with Apple** 을 켭니다.
2. Keys 에서 Sign in with Apple 키를 만들고 .p8 파일을 받습니다 (한 번만 받을 수 있고, 저장소에 올리지 않음).
3. 운영 환경 변수: `APPLE_CLIENT_IDS=com.dangsanchaek.app`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`(.p8 내용 전체).
   identity token 검증은 `APPLE_CLIENT_IDS` 만 있으면 되고, 나머지 키는 로그인 때 받은 authorization code 로 Apple refresh token 을 받아 두었다가
   **회원 탈퇴 때 애플 연결을 끊는 데**(App Store 심사 기준 5.1.1(v)) 씁니다. 키가 없거나 애플 서버 오류가 나도 로그인·탈퇴는 그대로 진행됩니다.

### 토큰
- 로그인/가입 응답: `accessToken`(JWT, 30분) + `refreshToken`(14일, 1회용·사용 시 새로 발급)
- 보호된 API 헤더: `Authorization: Bearer {accessToken}`
- 401 이면 `POST /auth/refresh` 로 재발급
- 소셜 로그인: 앱이 각 SDK 로 받은 토큰을 서버가 다시 검증
  - kakao / naver: SDK **access token** → 각 사 사용자정보 API 로 검증
  - google / apple: **ID 토큰(JWT)** → 공개키(JWKS) 서명 + `iss` + `aud` 검증  
    (`GOOGLE_CLIENT_IDS`, `APPLE_CLIENT_IDS` 환경변수에 앱 클라이언트ID/Bundle ID 등록 필요)
  - 처음 보는 계정이면 자동 가입 + `isNewUser: true` → 앱은 반려견 등록 온보딩으로 이동

## 4. API 목록
🔓 = 토큰 없이 호출 가능, 👑 = ADMIN

| 영역 | 메서드 · 경로 | 설명 |
|---|---|---|
| 인증 | 🔓 `POST /auth/signup` | 이메일 가입 `{email,password,nickname,emailVerificationToken?}` (비번: 영문+숫자 8~64자). `EMAIL_VERIFICATION_REQUIRED=true` 면 토큰 필수 |
| | 🔓 `POST /auth/email/send-code` | 인증코드 메일 발송 `{email}` (5분 유효, 60초 간격, 하루 10번. 가입된 이메일이면 보내지 않고 응답만 같음) |
| | 🔓 `POST /auth/email/verify-code` | `{email,code}` → `{verificationToken}` (30분, 1회용. 5번 틀리면 코드 무효) |
| | `GET/POST/DELETE /users/me/location-consent` | 위치정보 동의 조회 / 동의 `{termsVersion}` / 철회(산책 경로·진행 중 산책·사진 핀 삭제) |
| | 🔓 `POST /auth/password/send-code` · `POST /auth/password/reset` | 비밀번호 찾기: 메일 코드 발송 / 코드로 새 비밀번호 설정 (5분 유효, 5번 틀리면 다시 받기) |
| | 🔓 `POST /auth/login` | 이메일 로그인 (10분 안에 여러 번 틀리면 429 `LOGIN_TOO_MANY_ATTEMPTS`) |
| | 🔓 `POST /auth/social/{kakao\|google\|naver\|apple}` | 소셜 로그인/자동가입 `{token, nickname?, authorizationCode?}` (`authorizationCode` 는 Apple 만) |
| | 🔓 `POST /auth/refresh` | 토큰 재발급 `{refreshToken}` |
| | 🔓 `POST /auth/logout` | 로그아웃 `{refreshToken}` |
| | 🔓 `GET /auth/check-email?email=` · `GET /auth/check-nickname?nickname=` | 중복 확인 |
| 회원 | `GET /users/me` · `PATCH /users/me` | 내 정보 조회/수정(닉네임, 프로필 이미지) |
| | `PATCH /users/me/password` | 비밀번호 변경(이메일 가입자만, 변경 시 모든 기기 로그아웃) |
| | `DELETE /users/me` | 회원 탈퇴(개인정보 비식별화, 반려견·장바구니 삭제) |
| 반려견 | `POST /dogs` · `GET /dogs` · `GET/PATCH/DELETE /dogs/{id}` | 반려견 등록/목록/상세/부분수정/삭제 (최대 10마리) |
| 게시글 | 🔓 `GET /posts?category=&recruitStatus=&keyword=&page=&size=` | 목록 (로그인 시 `likedByMe` 포함) |
| | `POST /posts` · 🔓 `GET /posts/{id}` · `PATCH/DELETE /posts/{id}` | 작성/상세/수정/삭제(작성자만) |
| | `GET /users/me/posts` | 내가 쓴 글 |
| 좋아요 | `POST /posts/{id}/likes` · `DELETE /posts/{id}/likes` | 좋아요/취소 (멱등) |
| 댓글 | 🔓 `GET /posts/{id}/comments` · `POST /posts/{id}/comments` | 목록(답글 중첩) / 작성 `{content, parentId?}` |
| | `PATCH /comments/{id}` · `DELETE /comments/{id}` | 수정/삭제(작성자만) |
| 친구모집·품앗이 | 🔓 `GET /posts/{id}/participants` | 참여자 목록 |
| | `POST /posts/{id}/participants` · `DELETE /posts/{id}/participants` | 참여 신청/취소 (정원 초과·마감·본인글 차단) |
| | `PATCH /posts/{id}/recruit-status` | 작성자 모집 마감/재개 `{status: OPEN\|CLOSED}` |
| 상품 | 🔓 `GET /products?category=&keyword=&linkedOnly=` · 🔓 `GET /products/{id}` | 판매중 상품 목록/상세. `linkedOnly=true` 면 쿠팡 링크(`affiliateUrl`)가 있는 상품만 |
| | 👑 `GET/POST /admin/products` · 👑 `PATCH /admin/products/{id}` | 관리자 상품 관리 |
| 장바구니 | `GET /cart` · `POST /cart/items` · `PATCH/DELETE /cart/items/{id}` · `DELETE /cart` | 담기(같은 상품은 수량 합산)/수량변경/삭제/비우기 |
| 주문 | `POST /orders` | 주문 생성 → 재고 확보, `PENDING_PAYMENT`. `items`(바로구매) 또는 `cartItemIds`(장바구니) 중 하나 |
| | `GET /orders` · `GET /orders/{orderNo}` | 내 주문 목록/상세 |
| | `POST /orders/{orderNo}/payments/confirm` | 결제 승인 `{paymentKey, amount}` (서버 금액과 다르면 거부) → `PAID` |
| | `POST /orders/{orderNo}/cancel` | 취소(결제됐으면 PG 취소) + 재고 복구. 배송 시작(`SHIPPING`) 후에는 불가 |
| | 👑 `GET /admin/orders?status=` · 👑 `PATCH /admin/orders/{orderNo}/shipping` | 전체 주문 조회, 배송 상태 변경 `{status: SHIPPING|DELIVERED, courier?, trackingNumber?}` |
| 공지 | `GET /notices?page=&size=` · `GET /notices/{id}` | 운영자 공지 목록(최신순)/상세 |
| | 👑 `POST /admin/notices` · 👑 `PUT/DELETE /admin/notices/{id}` | 공지 작성·수정·삭제 `{title, content}` |
| 신고·차단 | `POST /reports` | 신고 `{targetType: POST|COMMENT|USER|FACILITY, targetId, reason: SPAM|ABUSE|SEXUAL|FRAUD|ETC, detail?}` (시설은 `CLOSED`·`WRONG_INFO`·`ETC`, 중복·본인 신고 불가) |
| | `POST /users/{id}/block` · `DELETE /users/{id}/block` · `GET /users/me/blocks` | 차단/해제/목록. 차단한 사용자의 글·댓글은 목록에서 빠짐 |
| 관리자 | 👑 `GET /admin/reports?status=` · 👑 `PATCH /admin/reports/{id}` | 신고 목록, 처리 `{action: HIDE|SUSPEND|DISMISS, memo?}` (같은 대상 신고 일괄 처리) |
| | 👑 `GET /admin/users?status=&keyword=` · 👑 `PATCH /admin/users/{id}/status` | 회원 검색, 이용정지/해제 `{status: SUSPENDED|ACTIVE}` (정지 시 로그인 불가 `USER_SUSPENDED`) |
| | 👑 `PATCH /admin/posts/{id}/visibility` · 👑 `PATCH /admin/comments/{id}/visibility` | 게시글·댓글 숨김/해제 `{hidden}` |
| | 👑 `PATCH /admin/facilities/{id}/visibility` | 폐업 등으로 신고된 시설 숨김/해제 `{hidden}` |
| | 👑 `GET /admin/posts?keyword=&page=&size=` | 전체 게시글 (모든 지역, 숨긴 글 포함) |
| | 👑 `DELETE /admin/posts/{id}` · 👑 `DELETE /admin/comments/{id}` | 게시글(사진·댓글 포함)·댓글 삭제. 검토 대기 신고는 조치 완료로 닫힘 |

게시글 `category`: `FREE`(자유) / `WALK_MATE`(산책 친구 모집) / `CARE_SHARE`(케어 품앗이).
모집글은 `meetAt`(미래 일시)·`maxParticipants` 필수, `placeName/latitude/longitude` 선택.

결제 흐름(토스페이먼츠): `POST /orders` → 앱에서 토스 결제창(orderId=`orderNo`, amount=`totalAmount`, orderName=`orderName`) → successUrl 의 `paymentKey/amount` 로 `confirm` 호출. 결제 대기 주문은 30분 뒤 자동 취소·재고 복구.

### 오류 응답 형식
```json
{ "status": 409, "code": "EMAIL_ALREADY_EXISTS", "message": "이미 사용 중인 이메일입니다." }
{ "status": 400, "code": "INVALID_INPUT", "message": "요청 값이 올바르지 않습니다.",
  "errors": [{ "field": "password", "message": "비밀번호는 영문과 숫자를 포함해 ..." }] }
```
전체 코드는 `common/exception/ErrorCode.java`.

## 5. 테이블 (Flyway `V1__init_schema.sql`)
```
users ─┬─< refresh_tokens
       ├─< dogs
       ├─< posts ─┬─< post_images
       │          ├─< comments (parent_id → comments, 답글 1단계)
       │          ├─< post_likes        (post_id,user_id UNIQUE)
       │          └─< post_participants (post_id,user_id UNIQUE)
       ├─< cart_items >── products      (user_id,product_id UNIQUE)
       └─< orders ─< order_items >── products  (주문 시점 상품명·가격 스냅샷)
```
| 테이블 | 주요 컬럼 |
|---|---|
| users | email(UNIQUE, 소셜은 null 가능), password_hash, nickname(UNIQUE), provider(LOCAL/KAKAO/GOOGLE/NAVER/APPLE)+provider_id(UNIQUE), role(USER/ADMIN), status(ACTIVE/DELETED) |
| dogs | user_id, name, breed, gender(MALE/FEMALE), birth_date, weight_kg, neutered, profile_image_url |
| posts | user_id, category, title, content, meet_at, place_name, latitude, longitude, max_participants, recruit_status(OPEN/CLOSED), participant_count, like_count, comment_count |
| products | name, description, category(FOOD/SNACK/TOY/WALK/HYGIENE/CLOTHING/ETC), price, stock, image_url, status(ON_SALE/HIDDEN) |
| orders | order_no(UNIQUE, PG orderId), user_id, status(PENDING_PAYMENT/PAID/CANCELLED), order_name, total_amount, 배송지, payment_key, payment_method, paid_at, cancelled_at |

동시성: 좋아요/댓글 수·재고는 원자적 UPDATE(`stock = stock - n WHERE stock >= n`), 모집 참여·결제는 행 잠금으로 초과/중복 처리를 막습니다.

## 6. 운영 배포 시 환경변수
`JWT_SECRET`(32바이트 이상), `DB_URL/DB_USERNAME/DB_PASSWORD`, `PAYMENT_MODE=toss`, `TOSS_SECRET_KEY`, `GOOGLE_CLIENT_IDS`, `APPLE_CLIENT_IDS`, `ADMIN_EMAILS`  
(`mock-enabled` 는 기본값 false, prod 프로필에서 켜지 마세요.)
