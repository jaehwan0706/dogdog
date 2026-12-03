package com.dangsanchaek.infra.service;

import com.dangsanchaek.config.properties.JwtProperties;
import com.dangsanchaek.config.properties.StorageProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;

/**
 * 업로드 파일의 서명된 URL. 파일은 어느 저장소에 있든 GET /files/{key}?expires=..&signature=.. 로 이 서버를 거쳐 내려준다
 * (FileController). 서명은 HMAC-SHA256(JWT 비밀키, "file:" + key + ":" + expires) 이라 별도 비밀값을 추가로 관리하지 않는다.
 */
@Component
public class FileUrlSigner {

    private final Duration urlTtl;
    private final byte[] signingKey;

    public FileUrlSigner(StorageProperties storage, JwtProperties jwt) {
        this.urlTtl = storage.urlTtl();
        this.signingKey = jwt.secret().getBytes(StandardCharsets.UTF_8);
    }

    public String signedUrl(String key) {
        long expires = Instant.now().plus(urlTtl).getEpochSecond();
        return "/files/" + key + "?expires=" + expires + "&signature=" + sign(key, expires);
    }

    /** key 형식이 맞고, 만료 전이며, 서명이 일치하는지 */
    public boolean verify(String key, long expires, String signature) {
        return ImageFiles.isValidKey(key)
                && expires >= Instant.now().getEpochSecond()
                && signature != null
                && MessageDigest.isEqual(sign(key, expires).getBytes(StandardCharsets.US_ASCII),
                                         signature.getBytes(StandardCharsets.US_ASCII));
    }

    private String sign(String key, long expires) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey, "HmacSHA256"));
            byte[] digest = mac.doFinal(("file:" + key + ":" + expires).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
