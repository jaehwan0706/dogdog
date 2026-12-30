package com.dangsanchaek;

import com.dangsanchaek.config.properties.StorageProperties;
import com.dangsanchaek.support.TestImages;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 로그인 시도 제한, 사진 검사, 소셜 로그인 확인값, 주문 막기 (#92) */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountPhotoProtectionFlowTest extends PostLaunchTestSupport {

    private static final String REDIRECT = "/auth/oauth/kakao/start?redirect=dangsanchaek://auth/callback";
    private static final String SERVER = "http://localhost:8090";

    @Autowired
    StorageProperties storage;

    @Test
    void 비밀번호를_여러_번_틀리면_맞는_비밀번호도_잠시_막고_다른_곳의_본인은_된다() throws Exception {
        String email = "limit" + UUID.randomUUID().toString().substring(0, 8) + "@test.dev";
        call(post("/auth/signup"), null, "{\"email\":\"%s\",\"password\":\"walk1234\"}".formatted(email))
                .andExpect(status().isCreated());
        for (int i = 0; i < 5; i++) login(email, "wrong1234", "9.9.9.9").andExpect(status().isUnauthorized());
        login(email, "walk1234", "9.9.9.9").andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("LOGIN_TOO_MANY_ATTEMPTS"))
                .andExpect(jsonPath("$.message").value(containsString("분 뒤")));
        login(email, "walk1234", "8.8.8.8").andExpect(status().isOk());
    }

    @Test
    void 확인값으로_시작한_소셜_로그인은_원본이_있어야_끝난다() throws Exception {
        String verifier = "test-verifier-" + UUID.randomUUID();
        String challenge = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.UTF_8)));

        exchange(ticket("&challenge=" + challenge), null).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_OAUTH_TICKET"));
        String ticket = ticket("&challenge=" + challenge);
        exchange(ticket, "wrong").andExpect(status().isUnauthorized());
        // 한 번 틀린 ticket 은 버려진다
        exchange(ticket, verifier).andExpect(status().isUnauthorized());
        exchange(ticket("&challenge=" + challenge), verifier).andExpect(status().isOk());
        // 1.1.0 이하 앱
        exchange(ticket(""), null).andExpect(status().isOk());
        fetch(REDIRECT + "&challenge=short", null).andExpect(status().isBadRequest());
    }

    @Test
    void 자체_판매를_하지_않으면_주문과_결제를_받지_않는다() throws Exception {
        Member member = signup();
        call(post("/orders"), member, """
                {"items":[{"productId":1,"quantity":1}],"receiverName":"보호자","receiverPhone":"010-1234-5678",
                 "zipCode":"04524","address":"서울"}""")
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ORDERS_NOT_AVAILABLE"));
        call(post("/orders/none/payments/confirm"), member, "{\"paymentKey\":\"pk\",\"amount\":1000}")
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ORDERS_NOT_AVAILABLE"));
        fetch("/orders", member).andExpect(status().isOk());
    }

    @Test
    void 올린_사진은_내용으로_검사하고_촬영_위치를_지운다() throws Exception {
        Member member = signup();
        upload(member, "<script>".getBytes(StandardCharsets.UTF_8)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_IMAGE_TYPE"));

        // 앱이 jpeg 라고 보내도 내용이 HEIC 면 HEIC 로 저장한다
        String res = upload(member, TestImages.resource("gps.heic")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String url = JsonPath.read(res, "$.imageUrl");
        assertThat(url).contains(".heic?");
        byte[] saved = mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(saved, StandardCharsets.ISO_8859_1)).doesNotContain("SECRET", "2026:01:02");
    }

    @Test
    void 관리자는_예전_사진의_숨은_정보를_확인하고_정리한다() throws Exception {
        Member member = signup();
        String res = upload(member, TestImages.plain("jpg", 0x112233)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String key = jdbc.queryForObject("select image_key from photo_pins where id = ?", String.class,
                JsonPath.<Integer>read(res, "$.id"));
        Path file = Path.of(storage.localDir()).resolve(key);
        Files.write(file, TestImages.resource("gps.jpg"));

        call(post("/admin/photos/metadata-cleanup"), member, "{\"apply\":false}").andExpect(status().isForbidden());
        Member admin = signupAdmin();
        assertThat(cleanup(admin, false)).isEqualTo(1);
        assertThat(Files.readAllBytes(file)).isEqualTo(TestImages.resource("gps.jpg"));
        assertThat(cleanup(admin, true)).isEqualTo(1);
        assertThat(new String(Files.readAllBytes(file), StandardCharsets.ISO_8859_1)).doesNotContain("SECRET");
        assertThat(cleanup(admin, false)).isZero();
    }

    /** 끝까지 이어 부른 뒤 숨은 정보가 있던 사진 수 */
    private int cleanup(Member admin, boolean apply) throws Exception {
        String cursor = null;
        int found = 0;
        do {
            String res = call(post("/admin/photos/metadata-cleanup"), admin, "{\"apply\":%s,\"cursor\":%s}"
                    .formatted(apply, cursor == null ? "null" : "\"" + cursor + "\""))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            found += JsonPath.<Integer>read(res, "$.found");
            cursor = JsonPath.read(res, "$.nextCursor");
        } while (cursor != null);
        return found;
    }

    private ResultActions login(String email, String password, String ip) throws Exception {
        return mvc.perform(post("/auth/login").header("CF-Connecting-IP", ip).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)));
    }

    private String ticket(String challenge) throws Exception {
        String callback = fetch(REDIRECT + challenge, null).andExpect(status().isFound())
                .andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        String app = fetch(callback.substring(SERVER.length()), null).andExpect(status().isFound())
                .andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        return app.substring(app.indexOf("ticket=") + "ticket=".length());
    }

    private ResultActions exchange(String ticket, String verifier) throws Exception {
        return call(post("/auth/oauth/exchange"), null, verifier == null
                ? "{\"ticket\":\"%s\"}".formatted(ticket)
                : "{\"ticket\":\"%s\",\"verifier\":\"%s\"}".formatted(ticket, verifier));
    }

    private ResultActions upload(Member member, byte[] bytes) throws Exception {
        return mvc.perform(multipart("/photo-pins").file(new MockMultipartFile("image", "a.jpg", "image/jpeg", bytes))
                .param("latitude", "37.5").param("longitude", "127.0")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + member.accessToken()));
    }
}
