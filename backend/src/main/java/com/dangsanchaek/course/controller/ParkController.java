package com.dangsanchaek.course.controller;

import com.dangsanchaek.course.dto.ParkDtos.ParkDetailResponse;
import com.dangsanchaek.course.dto.ParkDtos.ParkMapResponse;
import com.dangsanchaek.course.service.ParkMapService;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 지도의 공원 (전국도시공원정보표준데이터). 친화시설과 같이 로그인 없이 조회할 수 있다. */
@RestController
@RequiredArgsConstructor
public class ParkController {

    private final ParkMapService parkMapService;

    @GetMapping("/facilities/parks")
    public ParkMapResponse inBounds(
            @RequestParam @DecimalMin("-90") @DecimalMax("90") double swLat,
            @RequestParam @DecimalMin("-180") @DecimalMax("180") double swLng,
            @RequestParam @DecimalMin("-90") @DecimalMax("90") double neLat,
            @RequestParam @DecimalMin("-180") @DecimalMax("180") double neLng) {
        return parkMapService.findInBounds(swLat, swLng, neLat, neLng);
    }

    @GetMapping("/facilities/parks/{parkId}")
    public ParkDetailResponse detail(@PathVariable Long parkId) {
        return parkMapService.getDetail(parkId);
    }
}
