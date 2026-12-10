package com.dangsanchaek.facility.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** 회원이 즐겨찾기한 친화시설 (회원·시설당 하나) */
@Getter
@Entity
@Table(name = "facility_favorites", uniqueConstraints = @UniqueConstraint(
        name = "uk_facility_favorites_user_facility", columnNames = {"user_id", "facility_id"}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class FacilityFavorite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "facility_id", nullable = false)
    private Facility facility;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public FacilityFavorite(Long userId, Facility facility) {
        this.userId = userId;
        this.facility = facility;
    }
}
