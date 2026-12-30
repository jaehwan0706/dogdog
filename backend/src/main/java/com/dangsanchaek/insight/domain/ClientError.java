package com.dangsanchaek.insight.domain;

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

/** 앱에서 난 오류. 같은 오류(fingerprint)는 한 줄에 횟수로 모으고, 누가 겪었는지는 저장하지 않는다. */
@Getter
@Entity
@Table(name = "client_errors")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClientError {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String fingerprint;

    @Column(nullable = false, length = 300)
    private String message;

    @Column(length = 2000)
    private String stack;

    @Column(length = 50)
    private String screen;

    @Column(nullable = false, length = 20)
    private String platform;

    @Column(name = "app_version", nullable = false, length = 20)
    private String appVersion;

    @Column(nullable = false)
    private boolean fatal;

    @Column(nullable = false)
    private int occurrences;

    @Column(name = "first_seen_at", nullable = false)
    private LocalDateTime firstSeenAt;

    @Column(name = "last_seen_at", nullable = false)
    private LocalDateTime lastSeenAt;

    public ClientError(String fingerprint, String message, String stack, String screen, String platform,
                       String appVersion, boolean fatal, LocalDateTime now) {
        this.fingerprint = fingerprint;
        this.message = message;
        this.stack = stack;
        this.screen = screen;
        this.platform = platform;
        this.appVersion = appVersion;
        this.fatal = fatal;
        this.occurrences = 1;
        this.firstSeenAt = now;
        this.lastSeenAt = now;
    }

    public void seenAgain(LocalDateTime now) {
        this.occurrences++;
        this.lastSeenAt = now;
    }
}
