package com.dangsanchaek.auth.service;

import com.dangsanchaek.moderation.service.ContentFilter;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.dto.AuthDtos.ChangePasswordRequest;
import com.dangsanchaek.auth.dto.AuthDtos.UpdateProfileRequest;
import com.dangsanchaek.auth.dto.AuthDtos.UserResponse;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.auth.domain.AuthProvider;
import com.dangsanchaek.auth.service.social.AppleAuthClient;
import com.dangsanchaek.auth.service.social.GoogleRevokeClient;
import com.dangsanchaek.auth.service.social.KakaoUnlinkClient;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserReader userReader;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final ApplicationEventPublisher eventPublisher;
    private final AppleAuthClient appleAuthClient;
    private final KakaoUnlinkClient kakaoUnlinkClient;
    private final GoogleRevokeClient googleRevokeClient;
    private final ContentFilter contentFilter;

    @Transactional(readOnly = true)
    public UserResponse getMe(Long userId) {
        return UserResponse.from(userReader.getActiveUser(userId));
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userReader.getActiveUser(userId);
        if (request.nickname() != null) {
            String nickname = request.nickname().strip();
            contentFilter.check(nickname);
            if (!nickname.equals(user.getNickname()) && userRepository.existsByNickname(nickname)) {
                throw new BusinessException(ErrorCode.NICKNAME_ALREADY_EXISTS);
            }
            user.changeNickname(nickname);
        }
        if (request.profileImageUrl() != null) {
            user.changeProfileImage(request.profileImageUrl().isBlank() ? null : request.profileImageUrl());
        }
        userRepository.flush();
        return UserResponse.from(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = userReader.getActiveUser(userId);
        if (!user.isLocal()) {
            throw new BusinessException(ErrorCode.PASSWORD_LOGIN_NOT_AVAILABLE);
        }
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BusinessException(ErrorCode.INVALID_CURRENT_PASSWORD);
        }
        user.changePassword(passwordEncoder.encode(request.newPassword()));
        tokenService.revokeAll(userId);
    }

    /** 회원 탈퇴 (앱스토어 심사 필수 요건). */
    @Transactional
    public void withdraw(Long userId) {
        User user = userReader.getActiveUser(userId);
        String appleRefreshToken = user.getAppleRefreshToken();
        String googleRefreshToken = user.getGoogleRefreshToken();
        String kakaoUserId = user.getProvider() == AuthProvider.KAKAO ? user.getProviderId() : null;
        user.withdraw();
        tokenService.revokeAll(userId);
        eventPublisher.publishEvent(new UserWithdrawnEvent(userId));
        // 소셜 서비스 쪽 연결도 끊는다 (Apple 은 심사 가이드라인 5.1.1(v)). 외부 호출이라 탈퇴가 확정된 뒤에 하고,
        // 각 클라이언트는 실패해도 로그만 남기므로 탈퇴에는 영향이 없다
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                if (appleRefreshToken != null) appleAuthClient.revoke(appleRefreshToken);
                if (kakaoUserId != null) kakaoUnlinkClient.unlink(kakaoUserId);
                if (googleRefreshToken != null) googleRevokeClient.revoke(googleRefreshToken);
            }
        });
    }
}
