package com.dangsanchaek.region.controller;

import com.dangsanchaek.region.dto.RegionDtos.RegionOptionsResponse;
import com.dangsanchaek.region.dto.RegionDtos.ResolvedRegionResponse;
import com.dangsanchaek.region.service.RegionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class RegionController {

    private final RegionService regionService;

    /** 좌표 → 행정동. 저장하지 않는다. 동네로 저장하려면 PUT /users/me/region */
    @GetMapping("/regions/resolve")
    public ResolvedRegionResponse resolve(@RequestParam double lat, @RequestParam double lng) {
        return regionService.resolve(lat, lng);
    }

    /** 동네 직접 선택: 시/도 → 시/군/구 → 행정동 */
    @GetMapping("/regions")
    public RegionOptionsResponse options(@RequestParam(required = false) String sido,
                                         @RequestParam(required = false) String sigungu) {
        return regionService.options(sido, sigungu);
    }
}
