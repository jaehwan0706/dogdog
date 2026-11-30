package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Sign in with Apple 서버 연동 값 (Apple 개발자 사이트 → Keys 에서 만든 키).
 * 로그인 검증 자체는 공개키로 하므로 이 값이 없어도 되지만, 탈퇴 시 애플 쪽 연결 해제(토큰 취소)에는 필요하다.
 *
 * @param teamId     Apple 개발자 Team ID (10자)
 * @param keyId      Sign in with Apple 키의 Key ID (10자)
 * @param privateKey 키 파일(.p8) 내용 전체. 줄바꿈이 그대로 있거나 "\n" 으로 이어 붙여도 된다
 */
@ConfigurationProperties("app.oauth.apple")
public record AppleSignInProperties(String teamId, String keyId, String privateKey) {

    public boolean configured() {
        return notBlank(teamId) && notBlank(keyId) && notBlank(privateKey);
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
