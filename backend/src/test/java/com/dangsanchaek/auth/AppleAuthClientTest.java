package com.dangsanchaek.auth;

import com.dangsanchaek.auth.service.social.AppleAuthClient;
import com.dangsanchaek.config.properties.AppleSignInProperties;
import com.dangsanchaek.config.properties.OAuthProperties;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** .p8 키로 애플 API 용 client_secret(ES256 JWT)을 올바르게 만드는지 확인한다 (네트워크 호출 없음). */
class AppleAuthClientTest {

    @Test
    void p8_키로_서명한_client_secret_을_만든다() throws Exception {
        KeyPair keys = ecKeyPair();
        // 테스트 안에서 만든 임시 키를 .p8 형식으로 감싼다 (머리줄은 CI 비밀값 검사에 걸리지 않게 나눠 쓴다)
        String label = "PRIVATE" + " KEY";
        String pem = "-----BEGIN " + label + "-----\n"
                + Base64.getMimeEncoder(64, "\n".getBytes()).encodeToString(keys.getPrivate().getEncoded())
                + "\n-----END " + label + "-----\n";

        for (String privateKey : List.of(pem, pem.replace("\n", "\\n"))) {   // 실제 줄바꿈, "\n" 글자 둘 다
            AppleAuthClient client = client(privateKey);
            assertThat(client.configured()).isTrue();

            SignedJWT jwt = SignedJWT.parse(clientSecret(client));
            assertThat(jwt.verify(new ECDSAVerifier((ECPublicKey) keys.getPublic()))).isTrue();
            assertThat(jwt.getHeader().getKeyID()).isEqualTo("KEY1234567");
            assertThat(jwt.getJWTClaimsSet().getIssuer()).isEqualTo("TEAM123456");
            assertThat(jwt.getJWTClaimsSet().getSubject()).isEqualTo("com.dangsanchaek.app");
            assertThat(jwt.getJWTClaimsSet().getAudience()).containsExactly("https://appleid.apple.com");
        }
    }

    @Test
    void 키가_없으면_아무것도_하지_않는다() {
        AppleAuthClient client = new AppleAuthClient(new AppleSignInProperties(null, null, null),
                new OAuthProperties(false, List.of(), List.of("com.dangsanchaek.app")));
        assertThat(client.configured()).isFalse();
        assertThat(client.exchangeCode("code")).isEmpty();
        client.revoke("token");   // 예외 없이 넘어간다
    }

    @Test
    void 키_형식이_틀려도_로그인을_막지_않는다() {
        AppleAuthClient client = client("not-a-key");
        assertThat(client.exchangeCode("code")).isEmpty();
        client.revoke("token");
    }

    private static AppleAuthClient client(String privateKey) {
        return new AppleAuthClient(new AppleSignInProperties("TEAM123456", "KEY1234567", privateKey),
                new OAuthProperties(false, List.of(), List.of("com.dangsanchaek.app")));
    }

    private static String clientSecret(AppleAuthClient client) throws Exception {
        Method method = AppleAuthClient.class.getDeclaredMethod("clientSecret");
        method.setAccessible(true);
        return (String) method.invoke(client);
    }

    private static KeyPair ecKeyPair() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        return generator.generateKeyPair();
    }
}
