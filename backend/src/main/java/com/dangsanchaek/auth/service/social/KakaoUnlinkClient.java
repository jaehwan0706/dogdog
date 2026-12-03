package com.dangsanchaek.auth.service.social;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * 회원 탈퇴 때 카카오 쪽 앱 연결을 끊는다 (어드민 키 + 회원번호). 어드민 키는 서버에만 둔다.
 * 키가 없으면 아무것도 하지 않고, 카카오 오류는 로그만 남겨 탈퇴를 막지 않는다.
 */
@Slf4j
@Component
public class KakaoUnlinkClient {

    private final String adminKey;
    private final RestClient http = SocialHttp.client("https://kapi.kakao.com");

    public KakaoUnlinkClient(@Value("${app.oauth.kakao-admin-key:}") String adminKey) {
        this.adminKey = adminKey.strip();
    }

    public void unlink(String kakaoUserId) {
        if (adminKey.isEmpty()) {
            log.warn("KAKAO_ADMIN_KEY 가 없어 카카오 연결을 끊지 못했습니다.");
            return;
        }
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("target_id_type", "user_id");
        form.add("target_id", kakaoUserId);
        try {
            http.post().uri("/v1/user/unlink")
                    .header(HttpHeaders.AUTHORIZATION, "KakaoAK " + adminKey)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            log.warn("카카오 연결 끊기 실패: {}", e.getMessage());
        }
    }
}
