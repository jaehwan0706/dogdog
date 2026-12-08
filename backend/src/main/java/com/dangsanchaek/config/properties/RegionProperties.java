package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param kakaoRestApiKey 카카오 REST API 키 (좌표 → 행정동). 비어 있으면 예시 동네를 쓴다 (로컬 개발용)
 */
@ConfigurationProperties("app.region")
public record RegionProperties(String kakaoRestApiKey) {

    public boolean hasKakaoKey() {
        return kakaoRestApiKey != null && !kakaoRestApiKey.isBlank();
    }
}
