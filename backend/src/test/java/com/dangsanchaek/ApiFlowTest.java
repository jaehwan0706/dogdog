package com.dangsanchaek;

import com.dangsanchaek.infra.mail.EmailSender;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * H2(MySQL 모드) + Flyway 마이그레이션 + Hibernate 스키마 검증 위에서 실제 API 흐름을 검증한다.
 */
// 자체 판매를 다시 시작할 때를 위해 주문 흐름도 계속 확인한다 (운영 기본값은 주문을 받지 않음)
@SpringBootTest(properties = "app.payment.orders-enabled=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiFlowTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    EmailSender emailSender;

    // ======================== 인증 ========================

    @Test
    void 이메일_회원가입_로그인_토큰재발급_로그아웃() throws Exception {
        String email = uniqueEmail();
        String body = """
                {"email":"%s","password":"walk1234","nickname":"%s"}""".formatted(email, uniqueNick());

        String signup = call(post("/auth/signup"), null, body).andExpect(status().isCreated())
                .andExpect(jsonPath("$.isNewUser").value(true))
                .andExpect(jsonPath("$.user.provider").value("LOCAL"))
                .andExpect(jsonPath("$.user.nicknameSetupRequired").value(false))
                .andReturn().getResponse().getContentAsString();

        // 이메일 중복
        call(post("/auth/signup"), null, body).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));
        call(get("/auth/check-email?email=" + email), null, null).andExpect(jsonPath("$.available").value(false));
        // 비밀번호 규칙 위반
        call(post("/auth/signup"), null, """
                {"email":"%s","password":"short","nickname":"%s"}""".formatted(uniqueEmail(), uniqueNick()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("password"));

        // 로그인 (이메일 대소문자 무시)
        call(post("/auth/login"), null, """
                {"email":"%s","password":"walk1234"}""".formatted(email.toUpperCase()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.isNewUser").value(false));
        call(post("/auth/login"), null, """
                {"email":"%s","password":"wrong1234"}""".formatted(email))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        // 토큰 없이 / 잘못된 토큰으로 보호 API
        call(get("/users/me"), null, null).andExpect(status().isUnauthorized());
        call(get("/users/me"), "not-a-jwt", null).andExpect(status().isUnauthorized());
        String access = JsonPath.read(signup, "$.accessToken");
        call(get("/users/me"), access, null).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(email));

        // 리프레시 토큰 회전: 새 토큰 발급, 이전 토큰 재사용 불가
        String refresh = JsonPath.read(signup, "$.refreshToken");
        String refreshed = call(post("/auth/refresh"), null, "{\"refreshToken\":\"" + refresh + "\"}")
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        call(post("/auth/refresh"), null, "{\"refreshToken\":\"" + refresh + "\"}")
                .andExpect(status().isUnauthorized());

        // 로그아웃 후 해당 리프레시 토큰 무효
        String refresh2 = JsonPath.read(refreshed, "$.refreshToken");
        call(post("/auth/logout"), null, "{\"refreshToken\":\"" + refresh2 + "\"}").andExpect(status().isNoContent());
        call(post("/auth/refresh"), null, "{\"refreshToken\":\"" + refresh2 + "\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void 신규_보호자_닉네임_설정_상태는_반려견_등록과_로그인_복구_후에도_유지() throws Exception {
        String signup = call(post("/auth/signup"), null, """
                {"email":"%s","password":"walk1234"}""".formatted(uniqueEmail()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.nicknameSetupRequired").value(true))
                .andReturn().getResponse().getContentAsString();
        String access = JsonPath.read(signup, "$.accessToken");
        String refresh = JsonPath.read(signup, "$.refreshToken");
        String suggestedName = JsonPath.read(signup, "$.user.nickname");

        call(post("/dogs"), access, "{\"name\":\"보리\"}").andExpect(status().isCreated());
        String resumed = call(post("/auth/refresh"), null, """
                {"refreshToken":"%s"}""".formatted(refresh))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isNewUser").value(false))
                .andExpect(jsonPath("$.user.nicknameSetupRequired").value(true))
                .andReturn().getResponse().getContentAsString();

        String resumedAccess = JsonPath.read(resumed, "$.accessToken");
        call(patch("/users/me"), resumedAccess, """
                {"nickname":"%s"}""".formatted(suggestedName))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nicknameSetupRequired").value(false));
        call(get("/users/me"), resumedAccess, null)
                .andExpect(jsonPath("$.nickname").value(suggestedName))
                .andExpect(jsonPath("$.nicknameSetupRequired").value(false));
    }

    @Test
    void 소셜로그인_mock_신규가입후_재로그인_이메일충돌_탈퇴() throws Exception {
        String kakaoId = UUID.randomUUID().toString();
        String email = uniqueEmail();

        String first = call(post("/auth/social/kakao"), null, """
                {"token":"mock:%s:%s","nickname":"초코맘"}""".formatted(kakaoId, email))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isNewUser").value(true))
                .andExpect(jsonPath("$.user.provider").value("KAKAO"))
                .andExpect(jsonPath("$.user.nicknameSetupRequired").value(true))
                .andReturn().getResponse().getContentAsString();
        call(post("/auth/social/kakao"), null, "{\"token\":\"mock:%s:%s\"}".formatted(kakaoId, email))
                .andExpect(status().isOk()).andExpect(jsonPath("$.isNewUser").value(false));

        // 같은 이메일로 다른 소셜 가입 시도 → 409
        call(post("/auth/social/apple"), null, "{\"token\":\"mock:apple-%s:%s\"}".formatted(kakaoId, email))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_REGISTERED_WITH_OTHER_PROVIDER"));
        // 이메일 없는 Apple 가입은 닉네임 자동 생성
        call(post("/auth/social/apple"), null, "{\"token\":\"mock:apple-" + UUID.randomUUID() + "\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.nickname").isNotEmpty());
        // 미지원 provider / 실제 검증 실패 토큰
        call(post("/auth/social/facebook"), null, "{\"token\":\"mock:1\"}").andExpect(status().isBadRequest());
        call(post("/auth/social/google"), null, "{\"token\":\"invalid.id.token\"}")
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_SOCIAL_TOKEN"));

        // 탈퇴
        String access = JsonPath.read(first, "$.accessToken");
        call(post("/dogs"), access, "{\"name\":\"첫 반려견\"}").andExpect(status().isCreated());
        call(delete("/users/me"), access, null).andExpect(status().isNoContent());
        call(get("/users/me"), access, null).andExpect(status().isNotFound());
        // 탈퇴 후 같은 소셜 계정은 반려견 등록부터 다시 진행한다.
        String rejoined = call(post("/auth/social/kakao"), null, "{\"token\":\"mock:%s:%s\"}".formatted(kakaoId, email))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isNewUser").value(true))
                .andExpect(jsonPath("$.user.nicknameSetupRequired").value(true))
                .andReturn().getResponse().getContentAsString();
        String rejoinedAccess = JsonPath.read(rejoined, "$.accessToken");
        call(get("/dogs"), rejoinedAccess, null).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
    }

    // ======================== 반려견 ========================

    @Test
    void 반려견_등록_조회_수정_삭제_및_타인접근차단() throws Exception {
        String owner = signup();
        String other = signup();

        String created = call(post("/dogs"), owner, """
                {"name":"초코","breed":"푸들","gender":"MALE","birthDate":"2021-03-15","weightKg":4.2,"neutered":true}""")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("초코"))
                .andReturn().getResponse().getContentAsString();
        Integer dogId = JsonPath.read(created, "$.id");

        call(get("/dogs"), owner, null).andExpect(jsonPath("$", hasSize(1)));
        call(patch("/dogs/" + dogId), owner, "{\"weightKg\":4.5}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weightKg").value(4.5))
                .andExpect(jsonPath("$.breed").value("푸들"));
        call(get("/dogs/" + dogId), other, null).andExpect(status().isNotFound());
        call(post("/dogs"), owner, "{\"name\":\"\"}").andExpect(status().isBadRequest());
        call(delete("/dogs/" + dogId), owner, null).andExpect(status().isNoContent());
        call(get("/dogs"), owner, null).andExpect(jsonPath("$", hasSize(0)));
    }

    // ======================== 커뮤니티 ========================

    @Test
    void 게시글_좋아요_댓글_답글() throws Exception {
        String author = signup();
        String reader = signup();
        setRegion(author);
        setRegion(reader);

        String post = call(post("/posts"), author, """
                {"category":"FREE","title":"첫 산책","content":"한강 산책 다녀왔어요"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer postId = JsonPath.read(post, "$.id");

        // 동네 커뮤니티라 비로그인은 목록·상세 불가, 같은 시 회원은 가능
        call(get("/posts?category=FREE"), null, null).andExpect(jsonPath("$.code").value("REGION_REQUIRED"));
        call(get("/posts/" + postId), null, null).andExpect(status().isNotFound());
        call(get("/posts?category=FREE"), reader, null).andExpect(status().isOk());
        call(get("/posts/" + postId), reader, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.imageUrls", hasSize(0)));
        // 비로그인 작성 불가
        call(post("/posts"), null, "{\"category\":\"FREE\",\"title\":\"x\",\"content\":\"y\"}")
                .andExpect(status().isUnauthorized());

        // 좋아요 (멱등)
        call(post("/posts/" + postId + "/likes"), reader, null).andExpect(jsonPath("$.likeCount").value(1));
        call(post("/posts/" + postId + "/likes"), reader, null).andExpect(jsonPath("$.likeCount").value(1));
        call(get("/posts/" + postId), reader, null).andExpect(jsonPath("$.likedByMe").value(true));
        call(get("/posts"), reader, null).andExpect(status().isOk());
        call(delete("/posts/" + postId + "/likes"), reader, null).andExpect(jsonPath("$.likeCount").value(0));

        // 댓글 + 답글
        String comment = call(post("/posts/" + postId + "/comments"), reader, "{\"content\":\"귀여워요\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer commentId = JsonPath.read(comment, "$.id");
        String reply = call(post("/posts/" + postId + "/comments"), author,
                "{\"content\":\"감사합니다\",\"parentId\":" + commentId + "}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer replyId = JsonPath.read(reply, "$.id");
        // 답글의 답글 불가
        call(post("/posts/" + postId + "/comments"), reader, "{\"content\":\"x\",\"parentId\":" + replyId + "}")
                .andExpect(status().isBadRequest());
        call(get("/posts/" + postId + "/comments"), reader, null)
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].replies", hasSize(1)));
        call(get("/posts/" + postId), reader, null).andExpect(jsonPath("$.commentCount").value(2));

        // 남의 댓글 수정 불가, 본인 삭제 → 답글이 있으니 "삭제된 댓글" 로 남음
        call(patch("/comments/" + commentId), author, "{\"content\":\"hack\"}").andExpect(status().isForbidden());
        call(delete("/comments/" + commentId), reader, null).andExpect(status().isNoContent());
        call(get("/posts/" + postId + "/comments"), reader, null)
                .andExpect(jsonPath("$[0].deleted").value(true))
                .andExpect(jsonPath("$[0].replies", hasSize(1)));

        // 남의 글 수정/삭제 불가, 본인 삭제 가능
        call(patch("/posts/" + postId), reader, "{\"title\":\"hack\"}").andExpect(status().isForbidden());
        call(patch("/posts/" + postId), author, "{\"title\":\"수정된 제목\"}")
                .andExpect(jsonPath("$.title").value("수정된 제목"));
        call(delete("/posts/" + postId), author, null).andExpect(status().isNoContent());
        call(get("/posts/" + postId), author, null).andExpect(status().isNotFound());
    }

    @Test
    void 산책친구모집_품앗이_참여신청_정원_마감() throws Exception {
        String author = signup();
        String user1 = signup();
        String user2 = signup();
        String meetAt = LocalDateTime.now().plusDays(1).withNano(0).toString();
        setRegion(author);
        setRegion(user1);
        setRegion(user2);

        // 모집 필수값 누락
        call(post("/posts"), author, "{\"category\":\"WALK_MATE\",\"title\":\"산책 같이해요\",\"content\":\"저녁\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("RECRUIT_FIELDS_REQUIRED"));

        String post = call(post("/posts"), author, """
                {"category":"WALK_MATE","title":"산책 같이해요","content":"저녁 7시 한강",
                 "meetAt":"%s","placeName":"여의도 한강공원","latitude":37.528,"longitude":126.933,"maxParticipants":1}"""
                .formatted(meetAt))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.recruit.status").value("OPEN"))
                .andReturn().getResponse().getContentAsString();
        Integer postId = JsonPath.read(post, "$.id");

        call(post("/posts/" + postId + "/participants"), author, null).andExpect(status().isBadRequest());
        call(post("/posts/" + postId + "/participants"), user1, null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.participantCount").value(1));
        call(post("/posts/" + postId + "/participants"), user1, null).andExpect(status().isConflict());
        call(post("/posts/" + postId + "/participants"), user2, null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RECRUIT_FULL"));
        call(get("/posts/" + postId + "/participants"), user2, null).andExpect(jsonPath("$", hasSize(1)));
        call(get("/posts?category=WALK_MATE&recruitStatus=OPEN"), user2, null).andExpect(status().isOk());

        // 참여 취소 → 자리 남 → 작성자가 마감하면 신청 불가
        call(delete("/posts/" + postId + "/participants"), user1, null)
                .andExpect(jsonPath("$.participantCount").value(0));
        call(patch("/posts/" + postId + "/recruit-status"), user1, "{\"status\":\"CLOSED\"}")
                .andExpect(status().isForbidden());
        call(patch("/posts/" + postId + "/recruit-status"), author, "{\"status\":\"CLOSED\"}")
                .andExpect(jsonPath("$.status").value("CLOSED"));
        call(post("/posts/" + postId + "/participants"), user2, null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RECRUIT_CLOSED"));

        // 품앗이: 작성·참여 모두 면책 동의가 있어야 함. 자유글에는 참여 불가
        call(post("/posts"), author, """
                {"category":"CARE_SHARE","title":"주말 돌봄 품앗이","content":"서로 봐줘요","meetAt":"%s","maxParticipants":3}"""
                .formatted(meetAt)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("LIABILITY_AGREEMENT_REQUIRED"));
        String care = call(post("/posts"), author, """
                {"category":"CARE_SHARE","title":"주말 돌봄 품앗이","content":"서로 봐줘요","meetAt":"%s","maxParticipants":3,"liabilityAgreed":true}"""
                .formatted(meetAt)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String careParticipants = "/posts/" + JsonPath.read(care, "$.id") + "/participants";
        call(post(careParticipants), user1, null)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("LIABILITY_AGREEMENT_REQUIRED"));
        call(post(careParticipants), user1, "{\"liabilityAgreed\":true}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.participating").value(true));
        String free = call(post("/posts"), author, "{\"category\":\"FREE\",\"title\":\"t\",\"content\":\"c\"}")
                .andReturn().getResponse().getContentAsString();
        call(post("/posts/" + JsonPath.read(free, "$.id") + "/participants"), user2, null)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("NOT_RECRUIT_POST"));
    }

    // ======================== 마켓 ========================

    @Test
    void 상품_장바구니_주문_결제_취소_재고() throws Exception {
        String admin = signupAs("admin@test.dev");
        String user = signup();

        // 상품 등록은 관리자만
        String productBody = """
                {"name":"연어 사료 2kg","category":"FOOD","price":32000,"stock":5}""";
        call(post("/admin/products"), user, productBody).andExpect(status().isForbidden());
        String product = call(post("/admin/products"), admin, productBody)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer productId = JsonPath.read(product, "$.id");
        String snack = call(post("/admin/products"), admin, """
                {"name":"닭가슴살 육포","category":"SNACK","price":8900,"stock":1}""")
                .andReturn().getResponse().getContentAsString();
        Integer snackId = JsonPath.read(snack, "$.id");

        call(get("/products?category=FOOD"), null, null).andExpect(status().isOk());
        call(get("/products/" + productId), null, null).andExpect(jsonPath("$.stock").value(5));

        // 장바구니: 같은 상품은 수량 합산, 재고 초과 불가
        call(post("/cart/items"), user, "{\"productId\":" + productId + ",\"quantity\":1}").andExpect(status().isOk());
        String cart = call(post("/cart/items"), user, "{\"productId\":" + productId + ",\"quantity\":1}")
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].quantity").value(2))
                .andExpect(jsonPath("$.totalAmount").value(64000))
                .andReturn().getResponse().getContentAsString();
        call(post("/cart/items"), user, "{\"productId\":" + productId + ",\"quantity\":10}")
                .andExpect(status().isConflict());
        Integer cartItemId = JsonPath.read(cart, "$.items[0].cartItemId");

        // 장바구니 주문 → 재고 차감, 장바구니 비움
        String address = "\"receiverName\":\"홍길동\",\"receiverPhone\":\"010-1234-5678\",\"zipCode\":\"04524\",\"address\":\"서울시 중구\"";
        String order = call(post("/orders"), user, "{\"cartItemIds\":[" + cartItemId + "]," + address + "}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.totalAmount").value(64000))
                .andReturn().getResponse().getContentAsString();
        String orderNo = JsonPath.read(order, "$.orderNo");
        call(get("/products/" + productId), null, null).andExpect(jsonPath("$.stock").value(3));
        call(get("/cart"), user, null).andExpect(jsonPath("$.items", hasSize(0)));

        // 결제: 금액 위변조 거부 → 정상 승인 → 중복 승인 거부
        call(post("/orders/" + orderNo + "/payments/confirm"), user, "{\"paymentKey\":\"pk_test\",\"amount\":100}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PAYMENT_AMOUNT_MISMATCH"));
        call(post("/orders/" + orderNo + "/payments/confirm"), user, "{\"paymentKey\":\"pk_test\",\"amount\":64000}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAID"));
        call(post("/orders/" + orderNo + "/payments/confirm"), user, "{\"paymentKey\":\"pk_test\",\"amount\":64000}")
                .andExpect(status().isConflict());
        // 남의 주문 조회 불가
        call(get("/orders/" + orderNo), admin, null).andExpect(status().isNotFound());

        // 취소 → 재고 복구
        call(post("/orders/" + orderNo + "/cancel"), user, "{\"reason\":\"단순 변심\"}")
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        call(get("/products/" + productId), null, null).andExpect(jsonPath("$.stock").value(5));

        // 바로구매: 여러 상품 중 하나라도 재고 부족이면 전체 실패, 재고 부분 차감 없음
        call(post("/orders"), user, "{\"items\":[{\"productId\":" + productId + ",\"quantity\":2},{\"productId\":"
                + snackId + ",\"quantity\":2}]," + address + "}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("OUT_OF_STOCK"));
        call(get("/products/" + productId), null, null).andExpect(jsonPath("$.stock").value(5));

        // items 와 cartItemIds 둘 다 없음 → 400
        call(post("/orders"), user, "{" + address + "}").andExpect(status().isBadRequest());
        call(get("/orders"), user, null).andExpect(jsonPath("$.content", hasSize(1)));
    }

    // ======================== 신고·차단·관리자 ========================

    @Test
    void 신고_차단_관리자숨김_이용정지_배송() throws Exception {
        String admin = signupAs("admin-mod@test.dev");
        String writerEmail = uniqueEmail();
        String writerRes = call(post("/auth/signup"), null, """
                {"email":"%s","password":"walk1234","nickname":"%s"}""".formatted(writerEmail, uniqueNick()))
                .andReturn().getResponse().getContentAsString();
        String writer = JsonPath.read(writerRes, "$.accessToken");
        Integer writerId = JsonPath.read(writerRes, "$.user.id");
        String reporter = signup();
        setRegion(writer);
        setRegion(reporter);

        Integer postId = JsonPath.read(call(post("/posts"), writer, """
                {"category":"FREE","title":"신고 테스트","content":"광고 글입니다"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        call(post("/posts/" + postId + "/comments"), writer, "{\"content\":\"댓글\"}").andExpect(status().isCreated());

        // 신고: 중복·본인·없는 대상 불가
        String report = "{\"targetType\":\"POST\",\"targetId\":" + postId + ",\"reason\":\"SPAM\",\"detail\":\"광고\"}";
        call(post("/reports"), reporter, report).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"));
        call(post("/reports"), reporter, report).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ALREADY_REPORTED"));
        call(post("/reports"), writer, report).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CANNOT_REPORT_SELF"));
        call(post("/reports"), reporter, "{\"targetType\":\"POST\",\"targetId\":999999,\"reason\":\"SPAM\"}")
                .andExpect(status().isNotFound());

        // 차단: 차단한 사용자의 글·댓글이 안 보이고, 해제하면 다시 보인다
        String mine = "$.content[?(@.id == " + postId + ")]";
        call(post("/users/" + writerId + "/block"), reporter, null).andExpect(status().isNoContent());
        call(post("/users/" + writerId + "/block"), reporter, null).andExpect(status().isNoContent());
        call(get("/posts"), reporter, null).andExpect(jsonPath(mine, hasSize(0)));
        call(get("/posts"), writer, null).andExpect(jsonPath(mine, hasSize(1)));
        call(get("/posts/" + postId + "/comments"), reporter, null).andExpect(jsonPath("$", hasSize(0)));
        call(get("/users/me/blocks"), reporter, null).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(writerId));
        call(delete("/users/" + writerId + "/block"), reporter, null).andExpect(status().isNoContent());
        call(get("/posts"), reporter, null).andExpect(jsonPath(mine, hasSize(1)));

        // 관리자 API 는 ADMIN 만
        call(get("/admin/reports"), reporter, null).andExpect(status().isForbidden());

        // 신고 처리: 게시글 숨김 → 목록 제외, 작성자만 상세 조회
        String reports = call(get("/admin/reports?status=PENDING"), admin, null).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        Integer reportId = JsonPath.read(reports, "$.content[0].id");
        call(patch("/admin/reports/" + reportId), admin, "{\"action\":\"HIDE\",\"memo\":\"광고\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTION_TAKEN"))
                .andExpect(jsonPath("$.target.hidden").value(true));
        call(patch("/admin/reports/" + reportId), admin, "{\"action\":\"DISMISS\"}").andExpect(status().isConflict());
        call(get("/posts"), writer, null).andExpect(jsonPath(mine, hasSize(0)));
        call(get("/posts/" + postId), reporter, null).andExpect(status().isNotFound());
        call(get("/posts/" + postId), writer, null).andExpect(status().isOk()).andExpect(jsonPath("$.hidden").value(true));
        call(patch("/admin/posts/" + postId + "/visibility"), admin, "{\"hidden\":false}").andExpect(status().isNoContent());
        call(get("/posts/" + postId), reporter, null).andExpect(status().isOk());

        // 사용자 신고 → 이용정지: 로그인·글쓰기 불가, 해제하면 다시 로그인
        call(post("/reports"), reporter, "{\"targetType\":\"USER\",\"targetId\":" + writerId + ",\"reason\":\"ABUSE\"}")
                .andExpect(status().isCreated());
        Integer userReportId = JsonPath.read(call(get("/admin/reports?status=PENDING"), admin, null)
                .andReturn().getResponse().getContentAsString(), "$.content[0].id");
        call(patch("/admin/reports/" + userReportId), admin, "{\"action\":\"HIDE\"}").andExpect(status().isBadRequest());
        call(patch("/admin/reports/" + userReportId), admin, "{\"action\":\"SUSPEND\"}").andExpect(status().isOk());
        String login = "{\"email\":\"%s\",\"password\":\"walk1234\"}".formatted(writerEmail);
        call(post("/auth/login"), null, login).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("USER_SUSPENDED"));
        call(post("/posts"), writer, "{\"category\":\"FREE\",\"title\":\"t\",\"content\":\"c\"}")
                .andExpect(status().isNotFound());
        call(get("/admin/users?status=SUSPENDED"), admin, null).andExpect(jsonPath("$.content[?(@.id == " + writerId + ")]", hasSize(1)));
        call(patch("/admin/users/" + writerId + "/status"), admin, "{\"status\":\"ACTIVE\"}")
                .andExpect(jsonPath("$.status").value("ACTIVE"));
        call(post("/auth/login"), null, login).andExpect(status().isOk());

        // 배송: 결제 완료 → 배송중(송장) → 배송 완료, 배송 시작 후에는 구매자 취소 불가
        Integer productId = JsonPath.read(call(post("/admin/products"), admin, """
                {"name":"배송 테스트 간식","category":"SNACK","price":5000,"stock":10}""")
                .andReturn().getResponse().getContentAsString(), "$.id");
        String orderNo = JsonPath.read(call(post("/orders"), reporter, "{\"items\":[{\"productId\":" + productId
                + ",\"quantity\":1}],\"receiverName\":\"홍길동\",\"receiverPhone\":\"010-1234-5678\","
                + "\"zipCode\":\"04524\",\"address\":\"서울시 중구\"}")
                .andReturn().getResponse().getContentAsString(), "$.orderNo");
        String shipping = "{\"status\":\"SHIPPING\",\"courier\":\"CJ대한통운\",\"trackingNumber\":\"123456789\"}";
        call(patch("/admin/orders/" + orderNo + "/shipping"), admin, shipping).andExpect(status().isConflict());
        call(post("/orders/" + orderNo + "/payments/confirm"), reporter, "{\"paymentKey\":\"pk_test\",\"amount\":5000}")
                .andExpect(status().isOk());
        call(get("/admin/orders?status=PAID"), admin, null).andExpect(status().isOk());
        call(patch("/admin/orders/" + orderNo + "/shipping"), reporter, shipping).andExpect(status().isForbidden());
        call(patch("/admin/orders/" + orderNo + "/shipping"), admin, shipping).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SHIPPING"))
                .andExpect(jsonPath("$.trackingNumber").value("123456789"));
        call(post("/orders/" + orderNo + "/cancel"), reporter, "{}").andExpect(status().isConflict());
        call(patch("/admin/orders/" + orderNo + "/shipping"), admin, "{\"status\":\"DELIVERED\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DELIVERED"));
        call(get("/orders/" + orderNo), reporter, null).andExpect(jsonPath("$.deliveredAt").isNotEmpty());
    }

    // ======================== 쿠팡 제휴 마켓 ========================

    @Test
    void 쿠팡링크_상품_등록_허용주소검사_링크상품만조회() throws Exception {
        String admin = signupAs("admin-market@test.dev");
        call(post("/admin/products"), admin, """
                {"name":"피싱 링크","category":"WALK","price":0,"stock":0,"affiliateUrl":"https://coupang.com.evil.dev/a"}""")
                .andExpect(status().isBadRequest());
        call(post("/admin/products"), admin, """
                {"name":"http 링크","category":"WALK","price":0,"stock":0,"affiliateUrl":"http://link.coupang.com/a/x"}""")
                .andExpect(status().isBadRequest());

        Integer linked = JsonPath.read(call(post("/admin/products"), admin, """
                {"name":"제휴 리드줄","category":"WALK","price":0,"stock":0,"affiliateUrl":"https://link.coupang.com/a/test1","brand":"포조이","isRocket":true}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.affiliateUrl").value("https://link.coupang.com/a/test1"))
                .andExpect(jsonPath("$.brand").value("포조이"))
                .andExpect(jsonPath("$.isRocket").value(true))
                .andReturn().getResponse().getContentAsString(), "$.id");
        Integer unlinked = JsonPath.read(call(post("/admin/products"), admin, """
                {"name":"링크 없는 상품","category":"WALK","price":1000,"stock":1}""")
                .andReturn().getResponse().getContentAsString(), "$.id");

        String byId = "$.content[?(@.id == %d)]";
        call(get("/products?linkedOnly=true&size=50"), null, null)
                .andExpect(jsonPath(byId.formatted(linked), hasSize(1)))
                .andExpect(jsonPath(byId.formatted(unlinked), hasSize(0)));
        call(get("/products?size=50"), null, null).andExpect(jsonPath(byId.formatted(unlinked), hasSize(1)));

        call(patch("/admin/products/" + unlinked), admin, "{\"affiliateUrl\":\"https://www.coupang.com/vp/products/1\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brand").doesNotExist())
                .andExpect(jsonPath("$.isRocket").value(false));
        call(patch("/admin/products/" + unlinked), admin, "{\"brand\":\"댕댕\",\"isRocket\":true}")
                .andExpect(jsonPath("$.brand").value("댕댕"))
                .andExpect(jsonPath("$.isRocket").value(true));
        call(get("/products?linkedOnly=true&size=50"), null, null).andExpect(jsonPath(byId.formatted(unlinked), hasSize(1)));
    }

    // ======================== 서버 웹 로그인 (mock) ========================

    @Test
    void 서버웹로그인_시작_콜백_ticket교환_재사용불가() throws Exception {
        // 허용되지 않은 앱 주소·로그인 방식
        call(get("/auth/oauth/kakao/start?redirect=https://evil.dev/cb"), null, null)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REDIRECT_URI"));
        call(get("/auth/oauth/kakao/start?redirect=http://localhost:8082.evil.dev/cb"), null, null)
                .andExpect(status().isBadRequest());
        call(get("/auth/oauth/line/start?redirect=dangsanchaek://auth"), null, null).andExpect(status().isBadRequest());

        // 키가 없고 mock 이 켜져 있으면 바로 콜백으로 이동
        String toCallback = call(get("/auth/oauth/kakao/start?redirect=dangsanchaek://auth/callback"), null, null)
                .andExpect(status().isFound()).andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        org.assertj.core.api.Assertions.assertThat(toCallback).startsWith("http://localhost:8090/auth/oauth/kakao/callback?code=mock:");
        String callbackPath = toCallback.substring("http://localhost:8090".length());

        String toApp = call(get(callbackPath), null, null)
                .andExpect(status().isFound()).andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        org.assertj.core.api.Assertions.assertThat(toApp).startsWith("dangsanchaek://auth/callback?ticket=");
        String ticket = toApp.substring(toApp.indexOf("ticket=") + "ticket=".length());

        // 같은 state 로 콜백 재요청 불가
        call(get(callbackPath), null, null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_OAUTH_STATE"));

        call(post("/auth/oauth/exchange"), null, "{\"ticket\":\"" + ticket + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.provider").value("KAKAO"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty());
        call(post("/auth/oauth/exchange"), null, "{\"ticket\":\"" + ticket + "\"}")
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_OAUTH_TICKET"));

        // 사용자가 취소하면 앱 주소에 error 를 붙여 돌려보냄
        String toCallback2 = call(get("/auth/oauth/kakao/start?redirect=http://localhost:8082/auth/callback"), null, null)
                .andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        String state = toCallback2.substring(toCallback2.indexOf("state=") + "state=".length());
        String cancelled = call(get("/auth/oauth/kakao/callback?error=access_denied&state=" + state), null, null)
                .andExpect(status().isFound()).andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        org.assertj.core.api.Assertions.assertThat(cancelled).isEqualTo("http://localhost:8082/auth/callback?error=CANCELLED");
    }

    // ======================== helpers ========================

    private ResultActions call(MockHttpServletRequestBuilder req, String token, String body) throws Exception {
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    /** 글을 쓰려면 동네가 필요하다 (테스트는 키가 없어 예시 동네: 성수동) */
    private void setRegion(String token) throws Exception {
        call(put("/users/me/region"), token, "{\"latitude\":37.5446,\"longitude\":127.0447}")
                .andExpect(status().isOk());
    }

    private String signup() throws Exception {
        return signupAs(uniqueEmail());
    }

    /** 이메일 인증까지 마치고 가입한다 (관리자 이메일은 인증해야 ADMIN 이 된다) */
    private String signupAs(String email) throws Exception {
        call(post("/auth/email/send-code"), null, "{\"email\":\"%s\"}".formatted(email)).andExpect(status().isOk());
        org.mockito.ArgumentCaptor<String> html = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.Mockito.verify(emailSender).send(org.mockito.ArgumentMatchers.eq(email),
                org.mockito.ArgumentMatchers.anyString(), html.capture());
        String code = html.getValue().replaceAll("(?s).*>(\\d{6})<.*", "$1");
        String verified = call(post("/auth/email/verify-code"), null,
                "{\"email\":\"%s\",\"code\":\"%s\"}".formatted(email, code))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String res = call(post("/auth/signup"), null, """
                {"email":"%s","password":"walk1234","nickname":"%s","emailVerificationToken":"%s"}"""
                .formatted(email, uniqueNick(), JsonPath.<String>read(verified, "$.verificationToken")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.accessToken");
    }

    private static String uniqueEmail() {
        return "u" + UUID.randomUUID().toString().substring(0, 8) + "@test.dev";
    }

    private static String uniqueNick() {
        return "n" + UUID.randomUUID().toString().substring(0, 8);
    }
}
