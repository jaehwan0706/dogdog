package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;

import java.util.List;
import java.util.Optional;

/** 행정동 목록과 좌표 → 행정동 판별. 운영은 PostGIS(admin_dong), H2 테스트는 예시 동네. */
public interface RegionDirectory {

    /** 좌표가 들어 있는 행정동. 경계 밖(바다 등)이면 empty */
    Optional<Region> resolve(double latitude, double longitude);

    /** 행정동 코드 10자리로 찾기 */
    Optional<Region> findByCode(String code);

    /** code 행정동의 중심에서 radiusKm 안에 있는 행정동 코드 목록(자기 자신 포함). 못 찾으면 code 하나만 */
    List<String> nearbyCodes(String code, double radiusKm);

    /** 시/도 목록 (code: 행정동 코드 앞 2자리) */
    List<RegionOption> sidos();

    /** 시/군/구 목록 (code: 앞 5자리) */
    List<RegionOption> sigungus(String sido);

    /** 행정동 목록 (code: 10자리) */
    List<RegionOption> dongs(String sido, String sigungu);

    record RegionOption(String code, String name) {
    }
}
