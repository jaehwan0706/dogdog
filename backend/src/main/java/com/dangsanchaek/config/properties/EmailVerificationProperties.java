package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param required true 면 이메일 가입에 인증 토큰이 반드시 필요하다. false 면 토큰 없이도 가입된다 (인증 화면이 없는 1.0.0 앱 호환 기간).
 */
@ConfigurationProperties("app.email-verification")
public record EmailVerificationProperties(boolean required) {
}
