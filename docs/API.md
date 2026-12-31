# 댕산책 프론트엔드 API 기준

## 연결 원칙

화면은 API 호출을 직접 흩어지게 작성하지 않는다.

`screen → hook/service → api client → Spring Boot API`

백엔드가 준비되지 않은 기능은 같은 service 계약을 유지하는 mock adapter로 제공한다. 실제 API 연결 시 화면을 다시 작성하지 않는 것이 목표다.

## 예상 엔드포인트

- `POST /auth/login`
- `POST /auth/email/send-code`, `POST /auth/email/verify-code` (이메일 가입 인증, 서버에만 있고 앱은 쓰지 않음)
- `GET /auth/password/reset` (`{available}`: 메일 설정이 없으면 false, 앱은 문의 안내를 보여준다), `POST /auth/password/send-code` `{email}` (이메일로 가입한 회원에게만 보내지만 응답은 같음), `POST /auth/password/reset` `{email, code, newPassword}` (성공하면 204, 모든 기기 로그아웃)
- `GET /dogs`, `GET /dogs/{id}`
- `POST /dogs`, `PATCH /dogs/{id}` (사진 없이 JSON, 사진을 추가하거나 교체할 때는 같은 입력 필드와 `image` 파일을 multipart로 전송)
  - 기본 프로필 사진으로 변경하려면 PATCH JSON에 `profileImageUrl: ""`을 전송한다. 필드를 생략하면 기존 사진을 유지한다.
- `POST /walks/start` (`{dogId?}`, 진행 중인 산책이 있으면 409 `WALK_ALREADY_IN_PROGRESS`)
- `POST /walks/start-group` (`{dogIds: [1, 2]}`, 본인 소유의 서로 다른 반려견 2~10마리). 단일 산책과 동일한 경로·시간·거리를 한 번만 저장하고 모든 동반 반려견을 연결한다. 산책 응답의 `dogs: [{id, name}]` 에 동반 목록을 반환하며 기존 `dogId`/`dogName` 필드는 호환성을 위해 유지한다. 새 앱에서 다견 산책을 지원하려면 서버의 V20 마이그레이션 및 API가 먼저 배포되어야 한다.
- `GET /walks/current` (진행 중인 산책 + 경로, 없으면 204)
- `POST /walks/{id}/points` (`{points: [{seq, latitude, longitude}]}`, 최대 500개, 이미 받은 seq 는 무시 → `{lastSeq}`)
- `PATCH /walks/{id}/end` (`{points?}` 남은 좌표, 거리·시간은 서버가 계산)
- `GET /walks/{id}` (요약 + 경로), `DELETE /walks/{id}` (진행 중 취소 / 기록 삭제, 사진 핀은 남음)
- `POST /photo-pins` (multipart: `image` + `latitude`·`longitude`·`memo?`·`walkId?`)
- `GET /photo-pins` (내 핀 최신순)
- `DELETE /photo-pins/{id}`
- `GET /facilities?swLat&swLng&neLat&neLng&categories?&limit?` (로그인 불필요, 지도 범위 안 친화시설을 가운데에서 가까운 순으로 최대 300개 → `{facilities, truncated}`, 범위 한 변 최대 0.5도)
- `GET /facilities/search?q&lat&lng&categories?` (이름 검색, 가까운 순 최대 30개), `GET /facilities/{id}` (상세). 관리자가 숨긴 시설은 모두 빠지고 상세는 404
- `GET /facilities/parks?swLat&swLng&neLat&neLng` (로그인 불필요, 지도 '전체'와 '공원' 분류. 도시공원 데이터 최대 200곳 → `{parks: [{id, name, parkType, latitude, longitude, address}], truncated}`), `GET /facilities/parks/{id}`. 이름에 '공원'이 있는 여행지 시설은 `categoryLabel` 이 '공원'이다(`category` 는 예전 앱을 위해 `TRAVEL` 그대로)
- `GET /users/me/favorite-facilities` (내 즐겨찾기 시설, 최근 추가순), `PUT`/`DELETE /users/me/favorite-facilities/{facilityId}` (추가·해제, 여러 번 해도 결과 같음, 최대 200곳). 공원은 번호 체계가 달라 `/users/me/favorite-parks`, `/users/me/favorite-parks/{parkId}` 를 같은 방식으로 쓴다(응답은 `/facilities/parks` 의 공원과 같은 모양)
- `GET /recommendations/walk-times?lat&lng&dogId?` (지금부터 24시간 중 산책하기 좋은 시간 → `{current, bestSlots, hourly, daily, habit, sample, weatherAvailable, airAvailable}`, 국외 위치는 날씨 없이 습관·시간대만. `daily`: 오늘 포함 최대 10일, 앞 2~3일은 단기예보, 그 뒤는 기상청 중기예보(시/도 단위, 실패하면 그만큼 빠짐))
- `GET /recommendations/courses?lat&lng&minutes?&expanded?` (주변 공원·내가 걸었던 길 중 목표 시간에 맞는 코스 → `{targetMinutes, targetMeters, paceMetersPerMinute, courses}`, minutes 생략 시 평소 산책 시간. 기본은 가까운 공원을 우선하고, 가까운 공원이 없을 때만 사용자가 `expanded=true`를 요청하면 직선 반경 3km까지 넓혀 찾는다.)
- `GET/PUT /users/me/region` (내 동네. PUT `{latitude, longitude}` → 행정동으로 바꿔 저장(`verified: true`, 위치정보 동의 필요, 좌표는 저장 안 함) 또는 `{code}` → 목록에서 고른 행정동(`verified: false`). 응답에 `radiusKm`(동네 범위, 기본 5km) 포함. 동네를 못 찾으면 404 `REGION_NOT_FOUND`, 국외 좌표는 400 `REGION_OUT_OF_RANGE`, 없는 코드는 400 `REGION_CODE_INVALID`)
- `PATCH /users/me/region/radius` (`{radiusKm}`, 1~20 범위. 동네 범위 설정 — 당근마켓처럼 이 거리 안의 다른 동네 글도 `NEARBY` 목록에 섞여 보인다. 동네를 먼저 설정해야 함, 아니면 400 `REGION_REQUIRED`)
- `GET /regions/resolve?lat&lng` (좌표 → 행정동 `{code, sido, sigungu, dong, fullName}`, 저장 안 함. 오류는 위와 같음)
- `GET /regions?sido&sigungu` (동네 직접 선택 목록 `{level, items: [{code, name}]}`: 인자 없음 → 시/도, `sido` → 시/군/구, `sido`+`sigungu` → 행정동)
- `GET /posts?scope=NEARBY|CITY|DONG|COUNTRY|ALL&category?&topic?` (scope 생략 시 `NEARBY`: 내 동네 범위(반경, `radiusKm`) 안의 행정동 글. `CITY`: 내 동네가 속한 시 글(예전 버전 호환). `DONG`: 내 행정동 글만. 동네가 없으면 400 `REGION_REQUIRED`. `COUNTRY`: 지역 상관없이 모든 글(로그인 필요, 동네 없어도 됨). `ALL` 은 같은 목록이지만 관리자만(예전 버전 호환, 관리자가 아니면 403 `FORBIDDEN`). 앱은 '내 지역'(`NEARBY`)과 '전체'(`COUNTRY`) 버튼을 보여 준다. 글의 상세·댓글·참여는 지역과 상관없이 회원이면 할 수 있다. 응답의 `nearby` 는 보는 회원의 동네와 가까운 글인지(같은 시 또는 반경 안)이고, 가깝지 않은 모집 글은 참여를 신청하기 전까지 약속 장소(`recruit.placeName`·`latitude`·`longitude`)를 `null` 로 주고 `recruit.placeHidden` 이 true 다. `recruit.status` 는 약속 시간(케어는 돌봄 시작)이 지나면 작성자가 마감하지 않아도 `CLOSED` 이고 참여 신청은 409 `RECRUIT_CLOSED`. 시간을 뒤로 고치면 다시 `OPEN`. `topic` 은 자유게시판 말머리 DAILY·QUESTION·INFO·BRAG)
- `POST /posts` (작성자 동네로 등록, 동네 필수. `imageKeys` 최대 10장. 케어 품앗이는 `careEndAt`(돌봄이 끝나는 시간, 시작은 `meetAt`)과 `careDogId`(맡길 내 반려견)를 함께 보내고 응답은 `recruit.careEndAt`·`recruit.careDog {id, name, breed, weightKg}`. 예전 앱을 위해 서버에서는 선택값), `PATCH /posts/{id}` (`imageKeys` 를 보내면 사진 목록을 그 순서로 교체). 자유게시판 글은 `topic` 을 보내고(생략하면 DAILY) 수정 때 바꿀 수 있다. 글·댓글·닉네임에 금칙어(`backend/src/main/resources/moderation/banned-words.txt`, 허용 표현은 `allowed-words.txt`, 운영 중 추가는 환경변수 `CONTENT_FILTER_EXTRA_BANNED_WORDS`)가 있으면 400 `CONTENT_NOT_ALLOWED`
- `POST /posts/images` (multipart `image` 1장 → `{key, url}`)
- `GET /posts/{id}` (`imageUrls` 서명 URL + 수정용 `imageKeys`)
- `POST /posts/{id}/comments`
- `GET /notices?page=&size=` (운영자 공지, 최신순), `GET /notices/{id}`. 쓰기·수정·삭제는 관리자만: `POST /admin/notices`, `PUT`/`DELETE /admin/notices/{id}` (`{title, content}`)
- `GET /users/me`
- `GET/POST/DELETE /users/me/location-consent` (계정별 위치정보 동의. 철회하면 경로·사진 핀 삭제)
- `GET /dogs/{dogId}/health-records?month=yyyy-MM` (건강 기록 → `[{date, vomiting, vomitType, vomitCount, appetite, stool, energy, treatment, memo}]`), `PUT`/`DELETE /dogs/{dogId}/health-records/{yyyy-MM-dd}` (하루 저장·삭제)
- `POST /dogs/{dogId}/health-records/import` (`{records: [{date, record}]}` 최대 100일. 기기에만 있던 예전 기록 옮기기. 이미 있는 날짜는 덮어쓰지 않음 → `{imported}`)
- `PUT /users/me/push-token` (`{token, comments, recruits}`. 둘 다 false 면 토큰 삭제), `POST /auth/logout` (`{refreshToken, pushToken?}`. pushToken 을 보내면 그 기기 알림도 해제)
- `POST /client-errors` (`{errors: [{message, stack?, screen?, platform, appVersion, fatal}]}` 최대 10건, 로그인 필요. 보낸 회원은 저장하지 않음)
- `GET /users/me/walks?from=yyyy-MM-dd&to=yyyy-MM-dd` (종료된 산책 최신순, 생략 시 최근 30일. 50m 미만 산책도 내려주지만 앱의 횟수·합계·연속 기록과 서버의 습관 계산·첫 산책 통계에는 넣지 않는다)
- `GET /users/me/posts`
- `GET /products`, `GET /products/{id}`
- `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{id}`, `DELETE /cart/items/{id}`
- `POST /orders`, `GET /orders`, `GET /orders/{orderNo}` (자체 판매를 하지 않는 동안 주문 생성과 결제 승인은 403 `ORDERS_NOT_AVAILABLE`)
- `POST /orders/{orderNo}/payments/confirm`, `POST /orders/{orderNo}/cancel`
- `POST /reports`(시설은 `targetType: FACILITY`, 사유 `CLOSED`·`WRONG_INFO`·`ETC`), `POST/DELETE /users/{id}/block`, `GET /users/me/blocks`
- 관리자(ADMIN): `/admin/reports`, `/admin/users`, `PATCH /admin/facilities/{id}/visibility`(폐업 시설 숨김·해제 `{hidden}`), `GET /admin/posts?keyword=&page=`(모든 지역, 숨긴 글 포함), `/admin/posts|comments/{id}/visibility`(숨김·해제), `DELETE /admin/posts|comments/{id}`(되돌릴 수 없는 삭제. 검토 대기 신고는 조치 완료로 닫힘), `/admin/products`, `/admin/orders`, `/admin/insights/usage?days=7~90`(가입 → 반려견 등록 → 첫 산책 → 재방문 숫자), `/admin/insights/errors`(앱 오류 최근 50건), `POST /admin/photos/metadata-cleanup`(`{cursor, apply}` → `{checked, found, failed, nextCursor}`. 예전 사진의 숨은 정보 확인·정리를 10장씩, `nextCursor` 가 null 일 때까지 이어서 호출)

커뮤니티는 동네(시) 단위다. 커뮤니티 화면은 `src/hooks/useMyRegion.ts` 로 내 동네를 확인하고, 없으면 "현재 위치로 동네 설정" 카드를 보여준다(위치정보 동의 → 기기 권한 → 현재 위치 → `PUT /users/me/region`, `src/api/region/regionService.ts`). 위치 권한이 없거나 동네를 못 찾으면(404) 동네 설정 화면(`RegionPickerScreen`)에서 시/도 → 시/군/구 → 동을 직접 고른다. 직접 고른 동네는 '직접 선택'으로 표시된다. 서버는 PostGIS 행정동 경계 테이블 `admin_dong`(Flyway V22, 데이터는 `scripts/import_admin_dong.sh`)에서 `ST_Contains` 로 행정동을 찾는다. PostgreSQL 이 아닌 테스트(H2)에서는 예시 동네를 쓴다. 앱은 좌표를 URL 에 싣지 않도록 동네 저장에 `PUT` 본문을 쓴다. 목록 단위인 시(`region.city`)는 일반구가 있는 시는 시 전체(천안시 동남구·서북구 → 천안시), 그 밖에는 시·군·자치구다. 게시글 상세·댓글·좋아요·모집 참여도 같은 시 글만 가능하고 다른 시 글은 404 `POST_NOT_FOUND` 다(작성자 본인·관리자 예외, 동네를 옮겨도 '내가 쓴 글'에서 자기 글 관리 가능). 게시글 응답의 `region` 에는 시 이름만 있다(작성자 특정 방지). 위치정보 동의를 철회하면 위치로 인증한 동네가 지워지고(직접 고른 동네는 남음), 탈퇴하면 동네도 지워진다.

사진을 올리면 서버가 파일 내용으로 실제 사진(JPEG·PNG·WebP·HEIC)인지 확인하고, 촬영 위치·기기 같은 숨은 정보를 지운 뒤 저장한다(방향은 유지, 다시 압축하지 않음, `ImageSanitizer`). 사진이 아니면 400 `UNSUPPORTED_IMAGE_TYPE` 이다. 그 전에 올라온 사진은 설정 → 운영 관리 → 사용 현황 → 사진 속 숨은 정보에서 확인하고 정리한다.

이메일 로그인을 여러 번 틀리면 429 `LOGIN_TOO_MANY_ATTEMPTS` 와 남은 시간(최대 10분)을 돌려준다. 로그인을 시도한 곳과 이메일을 함께 세므로 다른 사람이 틀려도 본인은 보통 막히지 않는다.

게시글 사진은 글쓰기 화면에서 고른 사진을 등록할 때 `POST /posts/images` 로 한 장씩 올리고, 받은 `key` 를 순서대로 `imageKeys` 에 넣어 글을 등록·수정한다. 응답의 `imageUrls`·`thumbnailUrl` 은 1시간 유효한 서명 URL 이고, 수정 화면은 상세의 `imageKeys` 를 그대로 돌려보내 기존 사진을 유지한다. 다른 글에 이미 붙은 key 나 형식이 틀린 key 는 `INVALID_POST_IMAGE` 로 거부하며, 사진을 빼거나 글을 지우면 파일은 DB 변경이 확정된 뒤 정리한다.

반려견 사진을 업로드하면 서버가 파일 키를 보관하고 `profileImageUrl`에 유효 기간이 있는 서명 URL을 반환한다. 사진을 교체하거나 반려견을 삭제하면 기존 파일은 DB 변경이 확정된 뒤 정리한다.

소셜 로그인(카카오·구글)은 서버 웹 로그인 방식이다. `authService.socialLogin` 이 `expo-web-browser` 로 `/auth/oauth/{provider}/start` 를 열고, 서버가 앱 주소(`dangsanchaek://auth/callback`, Expo Go 는 `exp://…/--/auth/callback`, 웹은 `/auth/callback`)로 붙여 준 1회용 `ticket` 을 `POST /auth/oauth/exchange` 로 토큰과 바꾼다. 시작할 때 확인값의 해시(`challenge`)를, 교환할 때 원본(`verifier`)을 보내 로그인을 시작한 앱만 끝낼 수 있다(`loginProof.ts`). 확인값이 없는 1.1.0 이하 앱도 당분간 받는다. 자세한 흐름과 콘솔 설정은 `backend/README.md` 참고.

Apple 로그인은 iOS 에서만 보이며 웹 로그인 창을 쓰지 않는다. `authService.appleLogin` 이 `expo-apple-authentication` 으로 받은 값을 `POST /auth/social/apple` 에 `{ token: identityToken, nickname, authorizationCode }` 로 보낸다. iOS 전용 코드는 `appleSignIn.ios.ts`, `AppleLoginButton.ios.tsx` 에만 두고, 다른 플랫폼 파일은 아무것도 하지 않는다.

인증·반려견·커뮤니티·내 정보는 각각 `src/api/auth/authService.ts`, `src/api/dog/dogService.ts`, `src/api/community/communityService.ts`, `src/api/user/userService.ts` 를 사용한다. 로그인 세션은 `src/store/authStore.ts`(Refresh Token 만 `src/store/tokenStorage.ts` 로 저장: 앱은 Keychain/Keystore, 웹은 localStorage. 앱 시작 시 `authService.restoreSession` 이 복구), 내 반려견 목록은 `src/store/dogStore.ts` 가 들고 있고, 반려견이 없으면 App 이 온보딩 화면을 띄운다. API 요청이 401 이면 `client.ts` 가 `/auth/refresh` 로 한 번 재발급 후 재시도한다. 사진 핀은 `src/api/map/photoPinService.ts` 를 사용한다. 사진은 운영에서 Supabase Storage(비공개 버킷), 로컬에서 서버 디스크에 저장되고, 응답의 `imageUrl` 은 1시간 유효한 서명 URL(`/files/...?expires=&signature=`)이라 지도 탭에 돌아올 때마다 목록을 다시 불러온다. 산책은 `src/api/walk/walkService.ts` 를 사용하고, 홈의 오늘·이번 주 통계와 산책 기록 목록(`WalkHistoryScreen`)은 `GET /users/me/walks` 결과를 앱에서 집계한다(`src/utils/walkStats.ts`, 칼로리는 선택한 반려견 체중 × km × 0.8 추정). 친화시설은 `src/api/facility/facilityService.ts` 를 사용한다. 데이터는 한국문화정보원 '전국 반려동물 동반 가능 문화시설 위치 데이터'(공공데이터포털, 이용허락 제한 없음)로, 서버가 처음 뜰 때 `facilities` 테이블이 비어 있으면 `backend/src/main/resources/data/pet_facilities.csv.gz` 를 읽어 채운다(중복·동반 불가 시설 제외). categories 값: HOSPITAL, PHARMACY, CAFE, RESTAURANT, PET_SHOP, GROOMING, PET_CARE, STAY, TRAVEL, CULTURE. 홈의 날씨 카드·오늘의 추천 산책과 `WalkTimeScreen` 은 `src/api/recommendation/recommendationService.ts` 로 `GET /recommendations/walk-times` 를 부른다(위치는 이미 허용된 경우에만 조용히 받고, 없으면 허용 안내). 서버는 기상청 단기예보·초단기실황과 에어코리아(가까운 측정소 실시간 PM10·PM2.5 + 지역 예보)를 받아 시간마다 0~100점을 매기고, 최근 90일 산책 기록으로 평소 산책 시간대(최근일수록 가중)와 평소 산책 시간(중앙값)을 반영한다. 공공데이터 인증키는 `app.public-data.service-key`(환경변수 `PUBLIC_DATA_SERVICE_KEY`)이며, 비어 있으면 예시 날씨·미세먼지로 계산하고 응답의 `sample` 이 true 다. 맞춤 코스(`CourseScreen`, 홈 추천 카드의 '코스 보기')는 `src/api/course/courseService.ts` 로 `GET /recommendations/courses` 를 부르며, 추천 시간의 권장 산책 시간을 minutes 로 넘긴다. 서버는 목표 시간 × 내 평소 속도(최근 기록 중앙값, 없으면 분당 50m)로 목표 거리를 정하고, 주변 도시공원(전국도시공원정보표준데이터, 서버가 처음 뜰 때 `parks` 테이블이 비어 있으면 `backend/src/main/resources/data/city_parks.csv.gz` 를 읽어 채움, 중복·묘지공원 제외)과 최근 걸었던 경로를 거리 맞음·공원 크기·종류·화장실/음수대·주변 친화시설·다녀온 적 여부로 점수 매긴다. 공원 후보는 직선거리 × 1.3 왕복으로 먼저 추정하고, 상위 5곳은 TMAP 보행자 경로안내(`app.tmap.app-key`, 환경변수 `TMAP_APP_KEY`)로 실제 걷는 길을 받아 거리(편도 × 2)와 점수를 다시 계산한 뒤 경로 좌표를 `path` 로 내려준다(같은 출발·도착은 하루 캐시). 키가 없거나 TMAP 이 실패하면 직선 추정값을 쓰고 `path` 는 빈 배열이다.

신고·차단은 `src/api/moderation/moderationService.ts`, 관리자 기능은 `src/api/admin/adminService.ts`(서버 전용, mock 없음)를 사용한다. 관리자 메뉴는 `/users/me` 의 `role` 이 `ADMIN` 일 때만 마이페이지에 보이고, 실제 권한 검사는 서버가 한다.

마켓은 쿠팡 파트너스 제휴 방식이다. `MarketScreen` 은 `GET /products?linkedOnly=true` 로 쿠팡 링크(`affiliateUrl`)가 있는 상품만 보여주고, 사진을 누르면 쿠팡으로 이동한다. 상품 사진·링크는 관리자 메뉴에서 등록한다(쿠팡 도메인의 https 주소만 허용). 상품 카드(`components/shop/MarketProductGrid.tsx`)는 브랜드(`brand`)·로켓배송(`isRocket`, V9)·상품명·설명을 보여주고 카드 전체가 쿠팡 링크다(웹은 `<a target="_blank" rel="sponsored noopener noreferrer">`). 기본 추천 상품 121개는 `V8__coupang_catalog.sql` 이 서버 DB 에 한 번 넣는다(`mockProducts.ts` 와 같은 목록, 서버 없이 화면만 볼 때는 mock 이 쓰임). 앱에서 장바구니·주문 화면으로 들어가는 경로는 없고, 아래 자체 마켓 코드와 API 는 남아 있다.

자체 마켓은 `src/api/shop/shopService.ts` 계약을 사용한다. `EXPO_PUBLIC_API_BASE_URL` 이 없으면 `mockShopService`(하드코딩 상품·메모리 장바구니·테스트 결제), 있으면 `httpShopService` 로 백엔드를 호출한다.

푸시는 서버가 Expo Push API 로 보낸다(`push/service`). 댓글·답글·참여 신청이 저장된 뒤에 보내며, 본인과 차단한 사용자는 빼고, 문구에 닉네임과 글 내용을 넣지 않는다. 앱은 알림의 `postId` 로 글을 연다(`src/navigation/navigationRef.ts`). 산책 중에는 기록이 끊기지 않게 화면을 옮기지 않는다.

산책 위치는 `src/store/walkTracking.ts` 가 산책 중에만 받는다(화면을 꺼도 이어짐, 종료하면 멈춤). 아직 보내지 못한 좌표는 `src/store/walkDraft.ts` 가 기기에 적어 두고 이어서 기록할 때 다시 보낸다. **거리 규칙은 앱(`src/utils/geo.ts` `isRouteGap`)과 서버(`walk/service/Distance.java`)가 같아야 한다**: 앞 좌표에서 60초가 넘게 지나고 50m 넘게 떨어졌으면 기록이 끊긴 것으로 보고 그 직선거리를 더하지 않는다.

## 주의사항

- 요청 제한 시간은 20초, 사진 올리기는 90초다(`client.ts`). 넘으면 `TIMEOUT` 오류. 연결 오류 자동 재시도는 GET 만 한 번 한다. 저장·삭제는 이미 처리됐을 수 있어 자동으로 다시 보내지 않는다.

- 인증은 JWT와 OAuth 2.0을 고려한다. 토큰 저장 방식은 플랫폼 보안 저장소를 포함해 별도 결정한다.
- 위치·사진·카메라 권한은 API 호출과 별개의 앱 상태로 관리한다.
- 모든 주요 호출에는 로딩·빈 결과·네트워크 오류·재시도 상태가 필요하다.
- 페이로드와 오류 형식은 백엔드 계약이 확정되면 TypeScript 타입으로 고정한다.

위치 기능은 화면에서 `locationConsentStore.require()`(계정별 동의 확인 → 동의 화면)를 거친 뒤에만 기기 권한을 묻는다. `useLocationPermission`·`useApproxLocation` 이 이미 확인하므로 새 화면도 이 훅을 쓴다. 계정에 딸린 전역·기기 상태를 새로 만들면 `src/store/accountState.ts` 의 `onAccountReset` 으로 등록해 로그아웃·계정 전환 때 지운다.
