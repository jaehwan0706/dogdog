package com.dangsanchaek.course.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.course.dto.ParkDtos.ParkSummaryResponse;
import com.dangsanchaek.course.service.ParkFavoriteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** 내 공원 즐겨찾기 (로그인 필요) */
@RestController
@RequiredArgsConstructor
public class ParkFavoriteController {

    private final ParkFavoriteService favoriteService;

    /** 최근에 추가한 것부터 */
    @GetMapping("/users/me/favorite-parks")
    public List<ParkSummaryResponse> list(@LoginUser Long userId) {
        return favoriteService.getMyFavorites(userId);
    }

    /** 즐겨찾기 추가 (이미 있으면 그대로) */
    @PutMapping("/users/me/favorite-parks/{parkId}")
    public ResponseEntity<Void> add(@LoginUser Long userId, @PathVariable Long parkId) {
        favoriteService.add(userId, parkId);
        return ResponseEntity.noContent().build();
    }

    /** 즐겨찾기 해제 (없으면 그대로) */
    @DeleteMapping("/users/me/favorite-parks/{parkId}")
    public ResponseEntity<Void> remove(@LoginUser Long userId, @PathVariable Long parkId) {
        favoriteService.remove(userId, parkId);
        return ResponseEntity.noContent().build();
    }
}
