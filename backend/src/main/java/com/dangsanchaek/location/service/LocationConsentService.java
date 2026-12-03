package com.dangsanchaek.location.service;

import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.location.domain.LocationConsent;
import com.dangsanchaek.location.domain.LocationConsentWithdrawnEvent;
import com.dangsanchaek.location.dto.LocationConsentDtos.LocationConsentResponse;
import com.dangsanchaek.location.repository.LocationConsentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class LocationConsentService {

    private final LocationConsentRepository repository;
    private final UserReader userReader;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public LocationConsentResponse get(Long userId) {
        userReader.getActiveUser(userId);
        return repository.findFirstByUserIdOrderByIdDesc(userId)
                .map(LocationConsentResponse::from)
                .orElseGet(LocationConsentResponse::none);
    }

    @Transactional
    public LocationConsentResponse agree(Long userId, String termsVersion) {
        userReader.getActiveUser(userId);
        return LocationConsentResponse.from(repository.save(new LocationConsent(userId, true, termsVersion.strip())));
    }

    /** 철회: 상태를 바꾸고 저장된 산책 경로·사진 핀을 함께 지운다. */
    @Transactional
    public void withdraw(Long userId) {
        userReader.getActiveUser(userId);
        String version = repository.findFirstByUserIdOrderByIdDesc(userId).map(LocationConsent::getTermsVersion).orElse("-");
        repository.saveAndFlush(new LocationConsent(userId, false, version));
        eventPublisher.publishEvent(new LocationConsentWithdrawnEvent(userId));
    }

    /**
     * 위치를 저장하기 전에 확인한다. 동의를 철회한 회원만 막는다.
     * 동의 화면이 없는 1.0.0 앱은 기록 자체가 없으므로 예전처럼 통과시킨다.
     */
    @Transactional(readOnly = true)
    public void requireNotWithdrawn(Long userId) {
        repository.findFirstByUserIdOrderByIdDesc(userId)
                .filter(consent -> !consent.isAgreed())
                .ifPresent(consent -> {
                    throw new BusinessException(ErrorCode.LOCATION_CONSENT_REQUIRED);
                });
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        repository.deleteAllByUserId(event.userId());
    }
}
