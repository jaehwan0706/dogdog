package com.dangsanchaek.auth.controller;

import com.dangsanchaek.common.ClientIp;
import com.dangsanchaek.auth.dto.AuthDtos.AvailabilityResponse;
import com.dangsanchaek.auth.dto.AuthDtos.LoginRequest;
import com.dangsanchaek.auth.dto.AuthDtos.LogoutRequest;
import com.dangsanchaek.auth.dto.AuthDtos.RefreshRequest;
import com.dangsanchaek.auth.dto.AuthDtos.ResetPasswordRequest;
import com.dangsanchaek.auth.dto.AuthDtos.SendEmailCodeRequest;
import com.dangsanchaek.auth.dto.AuthDtos.SendEmailCodeResponse;
import com.dangsanchaek.auth.dto.AuthDtos.SignupRequest;
import com.dangsanchaek.auth.dto.AuthDtos.SocialLoginRequest;
import com.dangsanchaek.auth.dto.AuthDtos.TokenResponse;
import com.dangsanchaek.auth.dto.AuthDtos.VerifyEmailCodeRequest;
import com.dangsanchaek.auth.dto.AuthDtos.VerifyEmailCodeResponse;
import com.dangsanchaek.auth.service.AuthService;
import com.dangsanchaek.auth.service.EmailVerificationService;
import com.dangsanchaek.auth.service.TokenService;
import com.dangsanchaek.push.service.PushService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final TokenService tokenService;
    private final EmailVerificationService emailVerificationService;
    private final PushService pushService;

    /** 이메일 인증코드 발송. 이미 가입된 이메일이어도 같은 응답을 준다 */
    @PostMapping("/email/send-code")
    public SendEmailCodeResponse sendEmailCode(@Valid @RequestBody SendEmailCodeRequest request) {
        return emailVerificationService.sendCode(request.email());
    }

    /** 이메일 인증코드 확인 → 가입에 쓰는 인증 토큰 */
    @PostMapping("/email/verify-code")
    public VerifyEmailCodeResponse verifyEmailCode(@Valid @RequestBody VerifyEmailCodeRequest request) {
        return emailVerificationService.verifyCode(request.email(), request.code());
    }

    /** 이메일 회원가입 (가입 즉시 로그인 토큰 발급) */
    @PostMapping("/signup")
    public ResponseEntity<TokenResponse> signup(@Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signup(request));
    }

    /** 이메일 로그인 */
    @PostMapping("/login")
    public TokenResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        return authService.login(request, ClientIp.of(http));
    }

    /** 비밀번호 찾기를 쓸 수 있는지. 메일 설정이 없으면 앱이 문의 안내를 보여준다 */
    @GetMapping("/password/reset")
    public AvailabilityResponse passwordResetAvailable() {
        return new AvailabilityResponse(emailVerificationService.canSendMail());
    }

    /** 비밀번호 찾기 인증코드 발송. 가입하지 않은 이메일이어도 같은 응답을 준다 */
    @PostMapping("/password/send-code")
    public SendEmailCodeResponse sendPasswordResetCode(@Valid @RequestBody SendEmailCodeRequest request) {
        return emailVerificationService.sendPasswordResetCode(request.email());
    }

    /** 인증코드로 비밀번호 새로 정하기 */
    @PostMapping("/password/reset")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request, HttpServletRequest http) {
        authService.resetPassword(request, ClientIp.of(http));
        return ResponseEntity.noContent().build();
    }

    /** 소셜 로그인/자동가입: provider = kakao | google | naver | apple */
    @PostMapping("/social/{provider}")
    public TokenResponse socialLogin(@PathVariable String provider, @Valid @RequestBody SocialLoginRequest request) {
        return authService.socialLogin(provider, request);
    }

    /** Access Token 재발급 (Refresh Token 회전) */
    @PostMapping("/refresh")
    public TokenResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return tokenService.refresh(request.refreshToken());
    }

    /** 로그아웃: 해당 기기의 Refresh Token 폐기, 이 기기의 푸시 토큰 삭제 */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody LogoutRequest request) {
        tokenService.revoke(request.refreshToken()).ifPresent(userId -> {
            if (request.pushToken() != null) pushService.remove(userId, request.pushToken());
        });
        return ResponseEntity.noContent().build();
    }

    /** 이메일 중복 확인 */
    @GetMapping("/check-email")
    public AvailabilityResponse checkEmail(@RequestParam @NotBlank String email) {
        return new AvailabilityResponse(authService.isEmailAvailable(email));
    }

    /** 닉네임 중복 확인 */
    @GetMapping("/check-nickname")
    public AvailabilityResponse checkNickname(@RequestParam @NotBlank String nickname) {
        return new AvailabilityResponse(authService.isNicknameAvailable(nickname));
    }
}
