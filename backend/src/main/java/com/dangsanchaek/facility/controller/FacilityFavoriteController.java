package com.dangsanchaek.facility.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.facility.dto.FacilityDtos.FacilitySummaryResponse;
import com.dangsanchaek.facility.service.FacilityFavoriteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 내 친화시설 즐겨찾기 (로그인 필요) */
@RestController
@RequiredArgsConstructor
public class FacilityFavoriteController {

    private final FacilityFavoriteService favoriteService;

    /** 최근에 추가한 것부터 */
    @GetMapping("/users/me/favorite-facilities")
    public List<FacilitySummaryResponse> list(@LoginUser Long userId) {
        return favoriteService.getMyFavorites(userId);
    }

    /** 즐겨찾기 추가 (이미 있으면 그대로) */
    @PutMapping("/users/me/favorite-facilities/{facilityId}")
    public ResponseEntity<Void> add(@LoginUser Long userId, @PathVariable Long facilityId) {
        favoriteService.add(userId, facilityId);
        return ResponseEntity.noContent().build();
    }

    /** 즐겨찾기 해제 (없으면 그대로) */
    @DeleteMapping("/users/me/favorite-facilities/{facilityId}")
    public ResponseEntity<Void> remove(@LoginUser Long userId, @PathVariable Long facilityId) {
        favoriteService.remove(userId, facilityId);
        return ResponseEntity.noContent().build();
    }
}
