package com.dangsanchaek.auth.service.social;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/** 회원 탈퇴 때 구글 쪽 연결을 끊는다 (refresh token 취소). 구글 오류는 로그만 남겨 탈퇴를 막지 않는다. */
@Slf4j
@Component
public class GoogleRevokeClient {

    private final RestClient http = SocialHttp.client("https://oauth2.googleapis.com");

    public void revoke(String refreshToken) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("token", refreshToken);
        try {
            http.post().uri("/revoke")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            log.warn("구글 연결 끊기 실패: {}", e.getMessage());
        }
    }
}
