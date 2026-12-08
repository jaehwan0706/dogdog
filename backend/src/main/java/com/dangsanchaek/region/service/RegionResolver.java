package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;

import java.util.Optional;

/** 좌표 → 행정동. 국내가 아니어서 동네를 찾지 못하면 empty, 외부 API 호출이 실패하면 RegionLookupException. */
public interface RegionResolver {

    Optional<Region> resolve(double latitude, double longitude);

    class RegionLookupException extends RuntimeException {
        public RegionLookupException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
