package com.dangsanchaek.push.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.push.dto.PushDtos.PushTokenRequest;
import com.dangsanchaek.push.service.PushService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class PushController {

    private final PushService pushService;

    /** 이 기기의 푸시 토큰과 알림 종류. 둘 다 false 면 토큰을 지운다. */
    @PutMapping("/users/me/push-token")
    public ResponseEntity<Void> register(@LoginUser Long userId, @Valid @RequestBody PushTokenRequest request) {
        pushService.register(userId, request);
        return ResponseEntity.noContent().build();
    }
}
