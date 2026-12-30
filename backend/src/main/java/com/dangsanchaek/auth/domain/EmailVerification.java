package com.dangsanchaek.auth.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** 인증코드 발송 1건. 이메일·코드·토큰은 해시로만 가진다. */
@Getter
@Entity
@Table(name = "email_verifications")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EmailVerification {

    public static final int MAX_FAILED_ATTEMPTS = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "email_hash", nullable = false, length = 64)
    private String emailHash;

    @Column(name = "code_hash", nullable = false, length = 64)
    private String codeHash;

    @Column(name = "code_expires_at", nullable = false)
    private LocalDateTime codeExpiresAt;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "token_hash", unique = true, length = 64)
    private String tokenHash;

    @Column(name = "token_expires_at")
    private LocalDateTime tokenExpiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public EmailVerification(String emailHash, String codeHash, LocalDateTime now, LocalDateTime codeExpiresAt) {
        this.emailHash = emailHash;
        this.codeHash = codeHash;
        this.createdAt = now;
        this.codeExpiresAt = codeExpiresAt;
    }

    public boolean isLocked() {
        return failedAttempts >= MAX_FAILED_ATTEMPTS;
    }

    public void fail() {
        failedAttempts++;
    }

    /** 확인을 마친 코드를 다시 쓸 수 없게 한다. */
    public void used(LocalDateTime now) {
        this.codeExpiresAt = now;
    }

    /** 코드 확인 성공: 코드는 더 쓸 수 없고 가입에 쓸 토큰을 발급한다. */
    public void verified(String tokenHash, LocalDateTime now, LocalDateTime tokenExpiresAt) {
        this.codeExpiresAt = now;
        this.tokenHash = tokenHash;
        this.tokenExpiresAt = tokenExpiresAt;
    }
}
