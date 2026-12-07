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
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/** 회원의 동네(행정동) 설정. 동네는 현재 위치로만 설정할 수 있다 (동네 인증). */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserRegionService {

    private final UserRegionRepository userRegionRepository;
    private final RegionResolver regionResolver;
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

    @Transactional
    public MyRegionResponse set(Long userId, RegionSetRequest request) {
        userReader.getActiveUser(userId);
        locationConsentService.requireNotWithdrawn(userId);
        Region region;
        try {
            region = regionResolver.resolve(request.latitude(), request.longitude())
                    .orElseThrow(() -> new BusinessException(ErrorCode.REGION_NOT_FOUND));
        } catch (RegionResolver.RegionLookupException e) {
            log.warn("동네 조회 실패: {}", e.getMessage());
            throw new BusinessException(ErrorCode.REGION_LOOKUP_FAILED);
        }
        UserRegion userRegion = userRegionRepository.findById(userId)
                .map(existing -> {
                    existing.change(region);
                    return existing;
                })
                .orElseGet(() -> userRegionRepository.save(new UserRegion(userId, region)));
        userRegionRepository.flush();
        return MyRegionResponse.from(userRegion);
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        userRegionRepository.deleteById(event.userId());
    }

    /** 위치정보 동의 철회: 위치로 인증한 동네도 지운다 (다시 동의하고 설정해야 동네 글을 볼 수 있다) */
    @EventListener
    public void onLocationConsentWithdrawn(LocationConsentWithdrawnEvent event) {
        userRegionRepository.deleteById(event.userId());
    }
}
