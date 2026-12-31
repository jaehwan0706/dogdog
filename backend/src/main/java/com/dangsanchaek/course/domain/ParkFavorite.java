package com.dangsanchaek.course.domain;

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

/** 회원이 즐겨찾기한 공원 (회원·공원당 하나) */
@Getter
@Entity
@Table(name = "park_favorites", uniqueConstraints = @UniqueConstraint(
        name = "uk_park_favorites_user_park", columnNames = {"user_id", "park_id"}))
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ParkFavorite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "park_id", nullable = false)
    private Park park;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public ParkFavorite(Long userId, Park park) {
        this.userId = userId;
        this.park = park;
    }
}
