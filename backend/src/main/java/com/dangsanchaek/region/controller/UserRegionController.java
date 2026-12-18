package com.dangsanchaek.region.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.region.dto.RegionDtos.MyRegionResponse;
import com.dangsanchaek.region.dto.RegionDtos.RegionRadiusRequest;
import com.dangsanchaek.region.dto.RegionDtos.RegionSetRequest;
import com.dangsanchaek.region.service.UserRegionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class UserRegionController {

    private final UserRegionService userRegionService;

    /** 내 동네. 설정 전이면 {"region": null} */
    @GetMapping("/users/me/region")
    public MyRegionResponse get(@LoginUser Long userId) {
        return userRegionService.get(userId);
    }

    /** 현재 위치로 동네 설정(재설정). 좌표는 행정동을 찾는 데만 쓰고 저장하지 않는다. */
    @PutMapping("/users/me/region")
    public MyRegionResponse set(@LoginUser Long userId, @Valid @RequestBody RegionSetRequest request) {
        return userRegionService.set(userId, request);
    }

    /** 동네 범위(반경, 1~20km) 설정. 당근마켓의 "동네 범위 설정"과 같은 기능. 동네를 먼저 설정해야 한다 */
    @PatchMapping("/users/me/region/radius")
    public MyRegionResponse setRadius(@LoginUser Long userId, @Valid @RequestBody RegionRadiusRequest request) {
        return userRegionService.setRadius(userId, request.radiusKm());
    }
}
