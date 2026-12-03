package com.dangsanchaek.location.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** 위치정보 이용 동의·철회 이력 한 건. 회원별 가장 최근 줄이 현재 상태다. */
@Getter
@Entity
@Table(name = "location_consents")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LocationConsent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false)
    private boolean agreed;

    @Column(name = "terms_version", nullable = false, length = 20)
    private String termsVersion;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public LocationConsent(Long userId, boolean agreed, String termsVersion) {
        this.userId = userId;
        this.agreed = agreed;
        this.termsVersion = termsVersion;
    }
}
