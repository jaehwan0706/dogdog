package com.dangsanchaek;

import com.dangsanchaek.auth.service.social.AppleAuthClient;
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

import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Apple 로그인: 로그인 때 받은 authorization code 로 Apple 토큰을 받아 두고, 탈퇴하면 그 토큰을 취소한다. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AppleSignInFlowTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    AppleAuthClient appleAuthClient;

    @Test
    void Apple_로그인때_토큰을_받아두고_탈퇴하면_취소한다() throws Exception {
        String appleId = "apple-" + UUID.randomUUID();
        when(appleAuthClient.exchangeCode("code-1")).thenReturn(Optional.of("apple-refresh-1"));

        String first = login(appleId, "code-1");
        org.assertj.core.api.Assertions.assertThat((Boolean) JsonPath.read(first, "$.isNewUser")).isTrue();
        verify(appleAuthClient).exchangeCode("code-1");

        // 이미 토큰이 있으면 다시 교환하지 않는다
        login(appleId, "code-2");
        verify(appleAuthClient, never()).exchangeCode("code-2");

        String access = JsonPath.read(first, "$.accessToken");
        mvc.perform(delete("/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + access))
                .andExpect(status().isNoContent());
        verify(appleAuthClient, times(1)).revoke("apple-refresh-1");
    }

    @Test
    void Apple_코드가_없어도_로그인되고_탈퇴때_취소하지_않는다() throws Exception {
        String appleId = "apple-" + UUID.randomUUID();
        String body = mvc.perform(post("/auth/social/apple").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"mock:%s\"}".formatted(appleId)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        String access = JsonPath.read(body, "$.accessToken");
        mvc.perform(delete("/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + access))
                .andExpect(status().isNoContent());
        verify(appleAuthClient, never()).revoke(anyString());
    }

    @Test
    void 카카오_로그인은_Apple_토큰을_교환하지_않는다() throws Exception {
        mvc.perform(post("/auth/social/kakao").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"mock:k-%s\",\"authorizationCode\":\"code-k\"}".formatted(UUID.randomUUID())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.provider").value("KAKAO"));
        verify(appleAuthClient, never()).exchangeCode(anyString());
    }

    private String login(String appleId, String code) throws Exception {
        return mvc.perform(post("/auth/social/apple").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"mock:%s\",\"authorizationCode\":\"%s\"}".formatted(appleId, code)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.provider").value("APPLE"))
                .andReturn().getResponse().getContentAsString();
    }
}
