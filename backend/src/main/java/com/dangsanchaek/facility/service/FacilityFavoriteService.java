package com.dangsanchaek.facility.service;

import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.facility.domain.Facility;
import com.dangsanchaek.facility.domain.FacilityFavorite;
import com.dangsanchaek.facility.dto.FacilityDtos.FacilitySummaryResponse;
import com.dangsanchaek.facility.repository.FacilityFavoriteRepository;
import com.dangsanchaek.facility.repository.FacilityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** 친화시설 즐겨찾기. 추가·삭제는 여러 번 눌러도 결과가 같다. */
@Service
@RequiredArgsConstructor
public class FacilityFavoriteService {

    /** 한 회원이 즐겨찾기할 수 있는 시설 수 */
    public static final int MAX_FAVORITES = 200;

    private final FacilityFavoriteRepository favoriteRepository;
    private final FacilityRepository facilityRepository;
    private final UserReader userReader;

    @Transactional
    public void add(Long userId, Long facilityId) {
        userReader.getActiveUser(userId);
        Facility facility = facilityRepository.findByIdAndHiddenFalse(facilityId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FACILITY_NOT_FOUND));
        if (favoriteRepository.existsByUserIdAndFacilityId(userId, facilityId)) return;
        if (favoriteRepository.countByUserId(userId) >= MAX_FAVORITES) {
            throw new BusinessException(ErrorCode.FAVORITE_LIMIT_EXCEEDED);
        }
        favoriteRepository.saveAndFlush(new FacilityFavorite(userId, facility));
    }

    @Transactional
    public void remove(Long userId, Long facilityId) {
        favoriteRepository.deleteByUserIdAndFacilityId(userId, facilityId);
    }

    @Transactional(readOnly = true)
    public List<FacilitySummaryResponse> getMyFavorites(Long userId) {
        return favoriteRepository.findAllByUserIdOrderByIdDesc(userId).stream()
                .map(FacilityFavorite::getFacility)
                .filter(facility -> !facility.isHidden())
                .map(FacilitySummaryResponse::from)
                .toList();
    }

    /** 탈퇴는 회원 행을 남기는(익명화) 방식이라 DB 의 ON DELETE CASCADE 가 동작하지 않아 직접 지운다 */
    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        favoriteRepository.deleteAllByUserId(event.userId());
    }
}
