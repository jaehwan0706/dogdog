package com.dangsanchaek.region.domain;

import com.dangsanchaek.common.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 회원이 설정한 동네 (회원당 1개). 현재 위치로 인증하거나 목록에서 직접 고른다. 다시 설정하면 덮어쓴다. */
@Getter
@Entity
@Table(name = "user_regions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserRegion extends BaseTimeEntity {

    /** 커뮤니티 동네 범위로 고를 수 있는 값(km). 당근마켓의 "동네 범위 설정"과 같은 역할 */
    public static final double MIN_RADIUS_KM = 1.0;
    public static final double MAX_RADIUS_KM = 20.0;
    public static final double DEFAULT_RADIUS_KM = 5.0;

    @Id
    private Long userId;

    @Embedded
    private Region region;

    /** 현재 위치로 인증했으면 true, 목록에서 직접 골랐으면 false */
    @Column(nullable = false)
    private boolean verified;

    /** 커뮤니티에서 내 동네 글과 함께 볼 다른 동네까지의 반경(km). 기본 5km */
    @Column(name = "radius_km", nullable = false)
    private double radiusKm = DEFAULT_RADIUS_KM;

    public UserRegion(Long userId, Region region, boolean verified) {
        this.userId = userId;
        this.region = region;
        this.verified = verified;
    }

    public void change(Region region, boolean verified) {
        this.region = region;
        this.verified = verified;
    }

    public void changeRadius(double radiusKm) {
        this.radiusKm = radiusKm;
    }
}
