package com.dangsanchaek.region.service;

import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.location.domain.LocationConsentWithdrawnEvent;
import com.dangsanchaek.location.service.LocationConsentService;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.domain.UserRegion;
import com.dangsanchaek.region.dto.RegionDtos.MyRegionResponse;
import com.dangsanchaek.region.dto.RegionDtos.RegionSetRequest;
import com.dangsanchaek.region.repository.UserRegionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/** 회원의 동네(행정동) 설정. 현재 위치로 인증하거나 목록에서 직접 고른다. */
@Service
@RequiredArgsConstructor
public class UserRegionService {

    private final UserRegionRepository userRegionRepository;
    private final RegionService regionService;
    private final UserReader userReader;
    private final LocationConsentService locationConsentService;

    @Transactional(readOnly = true)
    public MyRegionResponse get(Long userId) {
        userReader.getActiveUser(userId);
        return MyRegionResponse.from(userRegionRepository.findById(userId).orElse(null));
    }

    /** 설정하지 않았으면 empty */
    @Transactional(readOnly = true)
    public Optional<Region> findRegion(Long userId) {
        if (userId == null) return Optional.empty();
        return userRegionRepository.findById(userId).map(UserRegion::getRegion);
    }

    /** 커뮤니티 동네 범위(km). 동네를 설정하지 않았으면 기본값 */
    @Transactional(readOnly = true)
    public double findRadiusKm(Long userId) {
        if (userId == null) return UserRegion.DEFAULT_RADIUS_KM;
        return userRegionRepository.findById(userId).map(UserRegion::getRadiusKm).orElse(UserRegion.DEFAULT_RADIUS_KM);
    }

    @Transactional
    public MyRegionResponse setRadius(Long userId, double radiusKm) {
        userReader.getActiveUser(userId);
        UserRegion userRegion = userRegionRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REGION_REQUIRED));
        userRegion.changeRadius(radiusKm);
        return MyRegionResponse.from(userRegion);
    }

    /**
     * 동네 설정. 좌표를 보내면 현재 위치로 인증(위치정보 동의 필요), code 를 보내면 목록에서 직접 고른 동네.
     * 좌표는 행정동을 찾는 데만 쓰고 저장하지 않는다.
     */
    @Transactional
    public MyRegionResponse set(Long userId, RegionSetRequest request) {
        userReader.getActiveUser(userId);
        Region region;
        boolean verified;
        if (request.code() != null) {
            region = regionService.findByCode(request.code());
            verified = false;
        } else if (request.latitude() != null && request.longitude() != null) {
            locationConsentService.requireNotWithdrawn(userId);
            region = regionService.resolveRegion(request.latitude(), request.longitude());
            verified = true;
        } else {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        UserRegion userRegion = userRegionRepository.findById(userId)
                .map(existing -> {
                    existing.change(region, verified);
                    return existing;
                })
                .orElseGet(() -> userRegionRepository.save(new UserRegion(userId, region, verified)));
        userRegionRepository.flush();
        return MyRegionResponse.from(userRegion);
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        userRegionRepository.deleteById(event.userId());
    }

    /** 위치정보 동의 철회: 위치로 인증한 동네는 지운다. 직접 고른 동네는 위치정보가 아니라 남긴다 */
    @EventListener
    public void onLocationConsentWithdrawn(LocationConsentWithdrawnEvent event) {
        userRegionRepository.findById(event.userId())
                .filter(UserRegion::isVerified)
                .ifPresent(userRegionRepository::delete);
    }
}
