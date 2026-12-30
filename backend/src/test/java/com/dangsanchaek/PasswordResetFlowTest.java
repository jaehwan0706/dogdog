package com.dangsanchaek;

import com.dangsanchaek.infra.mail.EmailSender;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 비밀번호 찾기: 메일 코드로 새 비밀번호를 정한다. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PasswordResetFlowTest {

    @Autowired
    MockMvc mvc;
    @MockitoBean
    EmailSender emailSender;

    @BeforeEach
    void mailReady() {
        when(emailSender.configured()).thenReturn(true);
    }

    @Test
    void 코드로_비밀번호를_바꾸면_새_비밀번호로만_로그인된다() throws Exception {
        String email = signup();
        String refresh = JsonPath.read(login(email, "walk1234").andReturn().getResponse().getContentAsString(), "$.refreshToken");
        // 여러 번 틀려 막힌 상태에서도 비밀번호를 새로 정하면 바로 로그인된다
        for (int i = 0; i < 5; i++) login(email, "wrong1234").andExpect(status().isUnauthorized());
        login(email, "walk1234").andExpect(status().isTooManyRequests());

        send(email).andExpect(status().isOk());
        String code = lastCode(email);
        reset(email, code, "short").andExpect(status().isBadRequest());
        reset(email, code, "newwalk123").andExpect(status().isNoContent());

        login(email, "newwalk123").andExpect(status().isOk());
        login(email, "walk1234").andExpect(status().isUnauthorized());
        // 예전 로그인은 풀리고, 쓴 코드는 다시 쓸 수 없다
        json("/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(refresh)).andExpect(status().isUnauthorized());
        reset(email, code, "again1234").andExpect(jsonPath("$.code").value("EMAIL_CODE_EXPIRED"));
    }

    @Test
    void 다섯_번_틀리면_맞는_코드도_쓸_수_없다() throws Exception {
        String email = signup();
        send(email);
        String code = lastCode(email);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 4; i++) reset(email, wrong, "newwalk123").andExpect(jsonPath("$.code").value("EMAIL_CODE_MISMATCH"));
        reset(email, wrong, "newwalk123").andExpect(jsonPath("$.code").value("EMAIL_CODE_TOO_MANY_ATTEMPTS"));
        reset(email, code, "newwalk123").andExpect(status().isTooManyRequests());
        login(email, "walk1234").andExpect(status().isOk());
    }

    @Test
    void 가입하지_않았거나_소셜로_가입한_이메일은_메일_없이_응답만_같다() throws Exception {
        String unknown = email();
        String social = email();
        json("/auth/social/kakao", "{\"token\":\"mock:%s:%s\"}".formatted(UUID.randomUUID(), social)).andExpect(status().isOk());
        for (String email : new String[]{unknown, social}) {
            send(email).andExpect(status().isOk()).andExpect(jsonPath("$.expiresInSeconds").value(300));
            verify(emailSender, never()).send(eq(email), anyString(), anyString());
        }
    }

    @Test
    void 가입용_코드로는_비밀번호를_바꿀_수_없다() throws Exception {
        String email = email();
        json("/auth/email/send-code", "{\"email\":\"%s\"}".formatted(email)).andExpect(status().isOk());
        String signupCode = lastCode(email);
        json("/auth/signup", body(email)).andExpect(status().isCreated());
        reset(email, signupCode, "newwalk123").andExpect(jsonPath("$.code").value("EMAIL_CODE_EXPIRED"));
    }

    @Test
    void 메일_설정이_없으면_쓸_수_없다고_알린다() throws Exception {
        mvc.perform(get("/auth/password/reset")).andExpect(jsonPath("$.available").value(true));
        when(emailSender.configured()).thenReturn(false);
        mvc.perform(get("/auth/password/reset")).andExpect(jsonPath("$.available").value(false));
        send(email()).andExpect(status().isServiceUnavailable());
    }

    private String signup() throws Exception {
        String email = email();
        json("/auth/signup", body(email)).andExpect(status().isCreated());
        return email;
    }

    private static String body(String email) {
        return "{\"email\":\"%s\",\"password\":\"walk1234\",\"nickname\":\"p%s\"}"
                .formatted(email, UUID.randomUUID().toString().substring(0, 8));
    }

    private ResultActions login(String email, String password) throws Exception {
        return json("/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    private ResultActions send(String email) throws Exception {
        return json("/auth/password/send-code", "{\"email\":\"%s\"}".formatted(email));
    }

    private ResultActions reset(String email, String code, String password) throws Exception {
        return json("/auth/password/reset", "{\"email\":\"%s\",\"code\":\"%s\",\"newPassword\":\"%s\"}".formatted(email, code, password));
    }

    private String lastCode(String email) {
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(emailSender, atLeastOnce()).send(eq(email), anyString(), html.capture());
        return html.getValue().replaceAll("(?s).*>(\\d{6})<.*", "$1");
    }

    private ResultActions json(String url, String body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static String email() {
        return "r" + UUID.randomUUID().toString().substring(0, 8) + "@test.dev";
    }
}
