package com.dangsanchaek;

import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.infra.mail.EmailSender;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 이메일 인증을 필수로 켠 서버: 발송 제한·만료·5회 실패·토큰 검증. */
@SpringBootTest(properties = "app.email-verification.required=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EmailVerificationFlowTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    UserRepository users;
    @MockitoBean
    EmailSender emailSender;

    @Test
    void 인증하면_가입되고_토큰은_한_번만_쓸_수_있다() throws Exception {
        String email = email();
        send(email).andExpect(status().isOk()).andExpect(jsonPath("$.expiresInSeconds").value(300));
        String code = lastCode(email);
        assertThat(jdbc.queryForList("select email_hash || code_hash from email_verifications", String.class))
                .noneMatch(row -> row.contains(email) || row.equals(code));

        String token = token(email, code);
        // 닉네임 문제로 실패해도 같은 토큰으로 다시 가입할 수 있다
        String nick = nick();
        signup(email, token, "x").andExpect(status().isBadRequest());
        signup(email, token, nick).andExpect(status().isCreated()).andExpect(jsonPath("$.user.nickname").value(nick));
        assertThat(users.findByEmail(email).orElseThrow().isEmailVerified()).isTrue();
        // 이미 쓴 코드
        verifyCode(email, code).andExpect(jsonPath("$.code").value("EMAIL_CODE_EXPIRED"));
    }

    @Test
    void 인증_없이_또는_남의_토큰으로는_가입할_수_없다() throws Exception {
        String email = email();
        signup(email, null, nick()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_REQUIRED"));
        signup(email, "fake", nick()).andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_REQUIRED"));
        send(email);
        String token = token(email, lastCode(email));
        signup(email(), token, nick()).andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_REQUIRED"));
        jdbc.update("update email_verifications set token_expires_at = dateadd('minute', -1, current_timestamp) where token_hash is not null");
        signup(email, token, nick()).andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_REQUIRED"));
    }

    @Test
    void 재발송은_60초_하루_10번까지() throws Exception {
        String email = email();
        for (int i = 0; i < 10; i++) {
            send(email).andExpect(status().isOk());
            if (i == 0) {
                send(email.toUpperCase()).andExpect(status().isTooManyRequests())
                        .andExpect(jsonPath("$.code").value("EMAIL_CODE_RESEND_TOO_SOON"));
            }
            // 오늘 날짜는 유지한 채 60초가 지난 것처럼 만든다 (다른 날로 넘어가지 않게 자정으로)
            jdbc.update("update email_verifications set created_at = cast(current_date as timestamp)");
        }
        send(email).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("EMAIL_CODE_DAILY_LIMIT"));
    }

    @Test
    void 다섯_번_틀리면_맞는_코드도_쓸_수_없다() throws Exception {
        String email = email();
        send(email);
        String code = lastCode(email);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 4; i++) verifyCode(email, wrong).andExpect(jsonPath("$.code").value("EMAIL_CODE_MISMATCH"));
        verifyCode(email, wrong).andExpect(jsonPath("$.code").value("EMAIL_CODE_TOO_MANY_ATTEMPTS"));
        verifyCode(email, code).andExpect(status().isTooManyRequests());
    }

    @Test
    void 만료된_코드() throws Exception {
        String email = email();
        send(email);
        String code = lastCode(email);
        jdbc.update("update email_verifications set code_expires_at = dateadd('minute', -1, current_timestamp)");
        verifyCode(email, code).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("EMAIL_CODE_EXPIRED"));
    }

    @Test
    void 가입된_이메일은_메일을_보내지_않지만_응답은_같다() throws Exception {
        String email = email();
        mvc.perform(post("/auth/social/kakao").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"mock:%s:%s\"}".formatted(UUID.randomUUID(), email))).andExpect(status().isOk());
        send(email).andExpect(status().isOk()).andExpect(jsonPath("$.resendAfterSeconds").value(60));
        verify(emailSender, never()).send(eq(email), anyString(), anyString());
        send(email).andExpect(jsonPath("$.code").value("EMAIL_CODE_RESEND_TOO_SOON"));
    }

    @Test
    void 메일을_못_보내면_횟수가_줄지_않는다() throws Exception {
        String email = email();
        doThrow(new BusinessException(ErrorCode.EMAIL_SEND_FAILED)).when(emailSender).send(anyString(), anyString(), anyString());
        send(email).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("EMAIL_SEND_FAILED"));
        doNothing().when(emailSender).send(anyString(), anyString(), anyString());
        send(email).andExpect(status().isOk());
    }

    private ResultActions send(String email) throws Exception {
        return json("/auth/email/send-code", "{\"email\":\"%s\"}".formatted(email));
    }

    private ResultActions verifyCode(String email, String code) throws Exception {
        return json("/auth/email/verify-code", "{\"email\":\"%s\",\"code\":\"%s\"}".formatted(email, code));
    }

    private String token(String email, String code) throws Exception {
        return JsonPath.read(verifyCode(email, code).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(),
                "$.verificationToken");
    }

    private ResultActions signup(String email, String token, String nickname) throws Exception {
        String field = token == null ? "" : ",\"emailVerificationToken\":\"" + token + "\"";
        return json("/auth/signup", "{\"email\":\"%s\",\"password\":\"walk1234\",\"nickname\":\"%s\"%s}".formatted(email, nickname, field));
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
        return "e" + UUID.randomUUID().toString().substring(0, 8) + "@test.dev";
    }

    private static String nick() {
        return "e" + UUID.randomUUID().toString().substring(0, 8);
    }
}
