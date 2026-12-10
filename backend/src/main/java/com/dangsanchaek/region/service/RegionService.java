package com.dangsanchaek.region.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.dto.RegionDtos.RegionOptionsResponse;
import com.dangsanchaek.region.dto.RegionDtos.ResolvedRegionResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 좌표 → 행정동, 동네 직접 선택 목록.
 * 좌표는 판별에만 쓰고 저장하거나 로그에 남기지 않는다.
 */
@Service
@RequiredArgsConstructor
public class RegionService {

    // 한국(독도·마라도 포함)을 넉넉히 감싸는 범위. 이 밖이면 경계 테이블을 볼 필요가 없다
    private static final double MIN_LAT = 33.0, MAX_LAT = 38.7, MIN_LNG = 124.5, MAX_LNG = 132.0;

    private final RegionDirectory regionDirectory;

    public ResolvedRegionResponse resolve(double latitude, double longitude) {
        return ResolvedRegionResponse.from(resolveRegion(latitude, longitude));
    }

    /** 범위 밖이면 REGION_OUT_OF_RANGE(400), 경계 안의 행정동이 없으면(바다 등) REGION_NOT_FOUND(404) */
    public Region resolveRegion(double latitude, double longitude) {
        if (!(latitude >= MIN_LAT && latitude <= MAX_LAT && longitude >= MIN_LNG && longitude <= MAX_LNG)) {
            throw new BusinessException(ErrorCode.REGION_OUT_OF_RANGE);
        }
        return regionDirectory.resolve(latitude, longitude)
                .orElseThrow(() -> new BusinessException(ErrorCode.REGION_NOT_FOUND));
    }

    public Region findByCode(String code) {
        return regionDirectory.findByCode(code).orElseThrow(() -> new BusinessException(ErrorCode.REGION_CODE_INVALID));
    }

    /** sido 가 없으면 시/도, sido 만 있으면 시/군/구, 둘 다 있으면 행정동 목록 */
    public RegionOptionsResponse options(String sido, String sigungu) {
        if (isBlank(sido)) {
            if (!isBlank(sigungu)) throw new BusinessException(ErrorCode.INVALID_INPUT);
            return new RegionOptionsResponse("SIDO", regionDirectory.sidos());
        }
        if (isBlank(sigungu)) return new RegionOptionsResponse("SIGUNGU", regionDirectory.sigungus(sido.trim()));
        return new RegionOptionsResponse("DONG", regionDirectory.dongs(sido.trim(), sigungu.trim()));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
