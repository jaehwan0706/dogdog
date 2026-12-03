package com.dangsanchaek.location.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.location.dto.LocationConsentDtos.LocationConsentRequest;
import com.dangsanchaek.location.dto.LocationConsentDtos.LocationConsentResponse;
import com.dangsanchaek.location.service.LocationConsentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 위치정보 이용 동의 (회원별) */
@RestController
@RequestMapping("/users/me/location-consent")
@RequiredArgsConstructor
public class LocationConsentController {

    private final LocationConsentService service;

    @GetMapping
    public LocationConsentResponse get(@LoginUser Long userId) {
        return service.get(userId);
    }

    @PostMapping
    public LocationConsentResponse agree(@LoginUser Long userId, @Valid @RequestBody LocationConsentRequest request) {
        return service.agree(userId, request.termsVersion());
    }

    /** 동의 철회: 산책 경로와 사진 핀을 지운다 */
    @DeleteMapping
    public ResponseEntity<Void> withdraw(@LoginUser Long userId) {
        service.withdraw(userId);
        return ResponseEntity.noContent().build();
    }
}
