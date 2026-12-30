package com.dangsanchaek.course.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.course.domain.Park;
import com.dangsanchaek.course.dto.ParkDtos.ParkDetailResponse;
import com.dangsanchaek.course.dto.ParkDtos.ParkMapResponse;
import com.dangsanchaek.course.dto.ParkDtos.ParkSummaryResponse;
import com.dangsanchaek.course.repository.ParkRepository;
import com.dangsanchaek.facility.service.FacilityService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** 지도의 '공원' 분류. 산책 코스 추천에 쓰던 도시공원 데이터를 그대로 보여 준다. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ParkMapService {

    private final ParkRepository parkRepository;

    /** 지도 범위 안의 공원을 가운데에서 가까운 순으로 */
    public ParkMapResponse findInBounds(double swLat, double swLng, double neLat, double neLng) {
        if (swLat > neLat || swLng > neLng) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지도 범위가 올바르지 않습니다.");
        }
        if (neLat - swLat > FacilityService.MAX_SPAN_DEGREES || neLng - swLng > FacilityService.MAX_SPAN_DEGREES) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "지도를 더 확대해 주세요.");
        }
        int size = FacilityService.DEFAULT_MAP_RESULTS;
        double lat = (swLat + neLat) / 2;
        double cos = Math.cos(Math.toRadians(lat));
        List<Park> found = parkRepository.findInBounds(swLat, neLat, swLng, neLng, lat, (swLng + neLng) / 2,
                cos * cos, PageRequest.of(0, size + 1));
        return new ParkMapResponse(found.stream().limit(size).map(ParkSummaryResponse::from).toList(), found.size() > size);
    }

    public ParkDetailResponse getDetail(Long id) {
        return parkRepository.findById(id).map(ParkDetailResponse::from)
                .orElseThrow(() -> new BusinessException(ErrorCode.FACILITY_NOT_FOUND));
    }
}
