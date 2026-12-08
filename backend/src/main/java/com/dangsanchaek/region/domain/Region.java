package com.dangsanchaek.region.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 행정동 단위 동네. 회원(user_regions)과 게시글(posts)이 같은 컬럼 이름으로 함께 쓴다.
 * code 는 행정동 코드 10자리, sigunguCode 는 그 앞 5자리(시군구).
 * city 는 커뮤니티 목록을 묶는 단위: 일반구가 있는 시는 시 전체(천안시 동남구 → 천안시, 코드 44131 → 44130),
 * 그 밖의 시·군·자치구는 시군구 그대로(아산시, 성동구).
 */
@Getter
@Embeddable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Region {

    @Column(name = "region_code", length = 10)
    private String code;

    @Column(name = "region_sigungu_code", length = 5)
    private String sigunguCode;

    @Column(name = "region_sido", length = 20)
    private String sido;

    @Column(name = "region_sigungu", length = 30)
    private String sigungu;

    @Column(name = "region_dong", length = 30)
    private String dong;

    @Column(name = "region_city_code", length = 5)
    private String cityCode;

    @Column(name = "region_city", length = 30)
    private String city;

    public Region(String code, String sido, String sigungu, String dong) {
        if (code == null || code.length() < 5) {
            throw new IllegalArgumentException("행정동 코드가 올바르지 않습니다: " + code);
        }
        this.code = code;
        this.sigunguCode = code.substring(0, 5);
        this.sido = sido;
        // 세종시처럼 시군구가 없는 곳은 시도 이름을 쓴다
        this.sigungu = sigungu == null || sigungu.isBlank() ? sido : sigungu;
        this.dong = dong;
        // "천안시 동남구" 처럼 시군구 이름에 공백이 있으면 일반구 → 시 단위로 묶는다
        int space = this.sigungu.indexOf(' ');
        if (space > 0) {
            this.cityCode = code.substring(0, 4) + "0";
            this.city = this.sigungu.substring(0, space);
        } else {
            this.cityCode = this.sigunguCode;
            this.city = this.sigungu;
        }
    }

    /** 복사본 (다른 엔티티에 같은 값 객체 인스턴스를 공유하지 않도록) */
    public Region copy() {
        return new Region(code, sido, sigungu, dong);
    }
}
