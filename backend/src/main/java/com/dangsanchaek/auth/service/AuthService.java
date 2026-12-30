package com.dangsanchaek.auth.service;

import com.dangsanchaek.moderation.service.ContentFilter;
import com.dangsanchaek.auth.domain.AuthProvider;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.domain.UserRole;
import com.dangsanchaek.auth.dto.AuthDtos.LoginRequest;
import com.dangsanchaek.auth.dto.AuthDtos.ResetPasswordRequest;
import com.dangsanchaek.auth.dto.AuthDtos.SignupRequest;
import com.dangsanchaek.auth.dto.AuthDtos.SocialLoginRequest;
import com.dangsanchaek.auth.dto.AuthDtos.TokenResponse;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.auth.service.social.AppleAuthClient;
import com.dangsanchaek.auth.service.social.SocialProfile;
import com.dangsanchaek.auth.service.social.SocialTokenVerifierRegistry;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.AdminProperties;
import com.dangsanchaek.config.properties.EmailVerificationProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final NicknameGenerator nicknameGenerator;
    private final SocialTokenVerifierRegistry socialVerifiers;
    private final AdminProperties adminProperties;
    private final AppleAuthClient appleAuthClient;
    private final EmailVerificationService emailVerificationService;
    private final EmailVerificationProperties emailVerification;
    private final ContentFilter contentFilter;
    private final LoginAttemptLimiter loginAttempts;

    @Transactional
    public TokenResponse signup(SignupRequest request) {
        String email = normalizeEmail(request.email());
        boolean verified = request.emailVerificationToken() != null && !request.emailVerificationToken().isBlank();
        if (!verified && emailVerification.required()) {
            throw new BusinessException(ErrorCode.EMAIL_VERIFICATION_REQUIRED);
        }
        // 가입이 실패하면(닉네임 중복 등) 함께 되돌아가므로 같은 토큰으로 다시 시도할 수 있다
        if (verified) emailVerificationService.consumeToken(email, request.emailVerificationToken());
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }
        boolean nicknameSetupRequired = request.nickname() == null;
        contentFilter.check(request.nickname());
        String nickname = nicknameSetupRequired ? nicknameGenerator.generate(null) : request.nickname().strip();
        if (!nicknameSetupRequired && userRepository.existsByNickname(nickname)) {
            throw new BusinessException(ErrorCode.NICKNAME_ALREADY_EXISTS);
        }
        // 인증하지 않은 이메일로는 관리자 권한을 주지 않는다 (남의 관리자 이메일로 먼저 가입하는 것 방지)
        UserRole role = verified && adminProperties.isAdminEmail(email) ? UserRole.ADMIN : UserRole.USER;
        User user = userRepository.save(
                User.createLocal(email, passwordEncoder.encode(request.password()), nickname, role, nicknameSetupRequired, verified));
        return tokenService.issue(user, true);
    }

    @Transactional
    public TokenResponse login(LoginRequest request, String clientIp) {
        String email = normalizeEmail(request.email());
        loginAttempts.begin(email, clientIp);
        User user = userRepository.findByEmail(email)
                .filter(u -> (u.isActive() || u.isSuspended()) && u.isLocal())
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_CREDENTIALS));
        loginAttempts.succeeded(email, clientIp);
        // 비밀번호가 맞을 때만 정지 사실을 알려준다 (계정 존재 여부 노출 방지)
        if (user.isSuspended()) {
            throw new BusinessException(ErrorCode.USER_SUSPENDED);
        }
        return tokenService.issue(user, false);
    }

    /** 메일로 받은 코드로 비밀번호를 새로 정하고, 로그인돼 있던 모든 기기를 로그아웃한다. */
    @Transactional(noRollbackFor = BusinessException.class)
    public void resetPassword(ResetPasswordRequest request, String clientIp) {
        String email = normalizeEmail(request.email());
        emailVerificationService.consumePasswordResetCode(email, request.code());
        User user = userRepository.findByEmail(email)
                .filter(User::isLocal)
                .orElseThrow(() -> new BusinessException(ErrorCode.EMAIL_CODE_EXPIRED));
        user.resetPassword(passwordEncoder.encode(request.newPassword()));
        tokenService.revokeAll(user.getId());
        loginAttempts.clear(email, clientIp);
    }

    /**
     * 소셜 로그인. 처음 보는 소셜 계정이면 자동으로 가입시키고 isNewUser=true 를 돌려준다(→ 앱은 반려견 등록 온보딩으로 이동).
     */
    @Transactional
    public TokenResponse socialLogin(String providerPath, SocialLoginRequest request) {
        AuthProvider provider = AuthProvider.fromSocialPath(providerPath);
        SocialUser social = resolveSocialUser(provider, request.token(), request.nickname());
        User user = social.user();
        // Apple: 탈퇴 때 애플 연결을 끊을 수 있도록 refresh token 을 한 번 받아 둔다
        if (provider == AuthProvider.APPLE && user.getAppleRefreshToken() == null) {
            appleAuthClient.exchangeCode(request.authorizationCode()).ifPresent(user::linkAppleRefreshToken);
        }
        return tokenService.issue(user, social.isNew());
    }

    /** 소셜 토큰을 검증해 로그인하거나 처음이면 가입시킨다. 앱 SDK 토큰과 서버 웹 로그인 콜백이 함께 쓴다. */
    @Transactional
    public TokenResponse loginWithSocialToken(AuthProvider provider, String token, String refreshToken) {
        SocialUser social = resolveSocialUser(provider, token, null);
        if (provider == AuthProvider.GOOGLE && refreshToken != null) {
            social.user().linkGoogleRefreshToken(refreshToken);
        }
        return tokenService.issue(social.user(), social.isNew());
    }

    private SocialUser resolveSocialUser(AuthProvider provider, String token, String nickname) {
        SocialProfile profile = socialVerifiers.verify(provider, token);
        return userRepository.findByProviderAndProviderId(provider, profile.providerId())
                .map(user -> {
                    if (user.isSuspended()) throw new BusinessException(ErrorCode.USER_SUSPENDED);
                    return new SocialUser(user, false);
                })
                .orElseGet(() -> new SocialUser(registerSocialUser(provider, profile, nickname), true));
    }

    private record SocialUser(User user, boolean isNew) {
    }

    @Transactional(readOnly = true)
    public boolean isEmailAvailable(String email) {
        return !userRepository.existsByEmail(normalizeEmail(email));
    }

    @Transactional(readOnly = true)
    public boolean isNicknameAvailable(String nickname) {
        return !userRepository.existsByNickname(nickname.strip());
    }

    private User registerSocialUser(AuthProvider provider, SocialProfile profile, String requestedNickname) {
        String email = profile.email() == null ? null : normalizeEmail(profile.email());
        if (email != null && userRepository.existsByEmail(email)) {
            throw new BusinessException(ErrorCode.EMAIL_REGISTERED_WITH_OTHER_PROVIDER);
        }
        String preferred = requestedNickname != null && !requestedNickname.isBlank()
                ? requestedNickname : profile.nickname();
        String nickname = nicknameGenerator.generate(preferred);
        return userRepository.save(
                User.createSocial(provider, profile.providerId(), email, nickname, profile.profileImageUrl()));
    }

    static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
