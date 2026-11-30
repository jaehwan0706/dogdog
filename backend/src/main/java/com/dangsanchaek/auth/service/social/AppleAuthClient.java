package com.dangsanchaek.auth.service.social;

import com.dangsanchaek.config.properties.AppleSignInProperties;
import com.dangsanchaek.config.properties.OAuthProperties;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.interfaces.ECPrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.Optional;

/**
 * Sign in with Apple 서버 API.
 * - 로그인 때 앱이 받은 authorization code 를 Apple refresh token 으로 바꿔 둔다.
 * - 회원 탈퇴 때 그 토큰을 취소해 애플 쪽 "Apple로 로그인" 연결을 끊는다 (App Store 심사 가이드라인 5.1.1(v)).
 * 키 값이 없으면(로컬·테스트) 아무것도 하지 않는다. 애플 서버 오류는 로그만 남기고 로그인·탈퇴를 막지 않는다.
 */
@Slf4j
@Component
public class AppleAuthClient {

    private static final String APPLE_ISSUER = "https://appleid.apple.com";
    private static final Duration CLIENT_SECRET_TTL = Duration.ofMinutes(5);

    private final AppleSignInProperties properties;
    private final String clientId;
    private final RestClient http;

    public AppleAuthClient(AppleSignInProperties properties, OAuthProperties oauth) {
        this.properties = properties;
        // 앱 로그인의 client_id 는 Bundle ID (apple-client-ids 의 첫 번째 값)
        this.clientId = oauth.appleClientIds().isEmpty() ? null : oauth.appleClientIds().get(0);
        this.http = SocialHttp.client(APPLE_ISSUER);
    }

    public boolean configured() {
        return properties.configured() && clientId != null && !clientId.isBlank();
    }

    /** authorization code 를 Apple refresh token 으로 바꾼다. 실패하면 empty. */
    public Optional<String> exchangeCode(String authorizationCode) {
        if (!configured() || authorizationCode == null || authorizationCode.isBlank()) return Optional.empty();
        try {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("client_id", clientId);
            form.add("client_secret", clientSecret());
            form.add("code", authorizationCode);
            form.add("grant_type", "authorization_code");
            Map<String, Object> body = http.post().uri("/auth/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            Object refreshToken = body == null ? null : body.get("refresh_token");
            return refreshToken instanceof String token && !token.isBlank() ? Optional.of(token) : Optional.empty();
        } catch (RestClientException | IllegalStateException e) {
            log.warn("Apple authorization code 교환 실패: {}", e.getMessage());
            return Optional.empty();
        }
    }

    /** Apple refresh token 을 취소한다 (탈퇴). 실패해도 예외를 던지지 않는다. */
    public void revoke(String refreshToken) {
        if (!configured() || refreshToken == null || refreshToken.isBlank()) return;
        try {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("client_id", clientId);
            form.add("client_secret", clientSecret());
            form.add("token", refreshToken);
            form.add("token_type_hint", "refresh_token");
            http.post().uri("/auth/revoke")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException | IllegalStateException e) {
            log.warn("Apple 토큰 취소 실패: {}", e.getMessage());
        }
    }

    /** 애플 API 호출용 client_secret: .p8 키로 서명한 짧은 수명의 ES256 JWT. */
    String clientSecret() {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(properties.teamId().strip())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plus(CLIENT_SECRET_TTL)))
                .audience(APPLE_ISSUER)
                .subject(clientId)
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(properties.keyId().strip()).build(), claims);
        try {
            jwt.sign(new ECDSASigner(parsePrivateKey(properties.privateKey())));
        } catch (JOSEException e) {
            throw new IllegalStateException("Apple client secret 서명 실패", e);
        }
        return jwt.serialize();
    }

    /** .p8(PKCS#8 PEM) 내용을 EC 개인키로 읽는다. 줄바꿈이 실제 줄바꿈이든 "\n" 글자든 처리한다. */
    static ECPrivateKey parsePrivateKey(String pem) {
        // "-----BEGIN …-----" / "-----END …-----" 머리·꼬리 줄과 공백을 지우고 본문(base64)만 남긴다
        String base64 = pem.replace("\\n", "\n")
                .replaceAll("-----[A-Z ]+-----", "")
                .replaceAll("\\s", "");
        try {
            byte[] der = Base64.getDecoder().decode(base64);
            return (ECPrivateKey) KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(der));
        } catch (IllegalArgumentException | GeneralSecurityException | ClassCastException e) {
            throw new IllegalStateException("APPLE_PRIVATE_KEY 형식이 올바르지 않습니다 (.p8 파일 내용 전체를 넣어 주세요)", e);
        }
    }
}
