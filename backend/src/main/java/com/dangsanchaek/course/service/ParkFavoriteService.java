package com.dangsanchaek.course.service;

import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.course.domain.Park;
import com.dangsanchaek.course.domain.ParkFavorite;
import com.dangsanchaek.course.dto.ParkDtos.ParkSummaryResponse;
import com.dangsanchaek.course.repository.ParkFavoriteRepository;
import com.dangsanchaek.course.repository.ParkRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** 공원 즐겨찾기. 추가·삭제는 여러 번 눌러도 결과가 같다. */
@Service
@RequiredArgsConstructor
public class ParkFavoriteService {

    /** 한 회원이 즐겨찾기할 수 있는 공원 수 */
    public static final int MAX_FAVORITES = 200;

    private final ParkFavoriteRepository favoriteRepository;
    private final ParkRepository parkRepository;
    private final UserReader userReader;

    @Transactional
    public void add(Long userId, Long parkId) {
        userReader.getActiveUser(userId);
        Park park = parkRepository.findById(parkId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FACILITY_NOT_FOUND));
        if (favoriteRepository.existsByUserIdAndParkId(userId, parkId)) return;
        if (favoriteRepository.countByUserId(userId) >= MAX_FAVORITES) {
            throw new BusinessException(ErrorCode.FAVORITE_LIMIT_EXCEEDED);
        }
        favoriteRepository.saveAndFlush(new ParkFavorite(userId, park));
    }

    @Transactional
    public void remove(Long userId, Long parkId) {
        favoriteRepository.deleteByUserIdAndParkId(userId, parkId);
    }

    @Transactional(readOnly = true)
    public List<ParkSummaryResponse> getMyFavorites(Long userId) {
        return favoriteRepository.findAllByUserIdOrderByIdDesc(userId).stream()
                .map(ParkFavorite::getPark)
                .map(ParkSummaryResponse::from)
                .toList();
    }

    /** 탈퇴는 회원 행을 남기는(익명화) 방식이라 DB 의 ON DELETE CASCADE 가 동작하지 않아 직접 지운다 */
    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        favoriteRepository.deleteAllByUserId(event.userId());
    }
}
