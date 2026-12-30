package com.dangsanchaek.auth.dto;

import com.dangsanchaek.auth.domain.AuthProvider;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.domain.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

/**
 * 인증/회원 API 요청·응답 DTO 모음.
 */
public final class AuthDtos {

    private AuthDtos() {
    }

    static final String PASSWORD_REGEX = "^(?=.*[A-Za-z])(?=.*\\d)\\S{8,64}$";
    static final String PASSWORD_MESSAGE = "비밀번호는 영문과 숫자를 포함해 공백 없이 8~64자여야 합니다.";

    public record SignupRequest(
            @NotBlank(message = "이메일을 입력해 주세요.")
            @Email(message = "이메일 형식이 올바르지 않습니다.")
            @Size(max = 255)
            String email,

            @NotBlank(message = "비밀번호를 입력해 주세요.")
            @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE)
            String password,

            @Pattern(regexp = "(?s).*\\P{javaWhitespace}.*", message = "닉네임을 입력해 주세요.")
            @Size(min = 2, max = 20, message = "닉네임은 2~20자여야 합니다.")
            String nickname,

            // 이메일 인증을 마치고 받은 토큰. 1.0.0 앱은 보내지 않는다 (EmailVerificationProperties.required)
            @Size(max = 100) String emailVerificationToken
    ) {
    }

    public record SendEmailCodeRequest(
            @NotBlank(message = "이메일을 입력해 주세요.")
            @Email(message = "이메일 형식이 올바르지 않습니다.")
            @Size(max = 255) String email
    ) {
    }

    public record SendEmailCodeResponse(long expiresInSeconds, long resendAfterSeconds) {
    }

    public record VerifyEmailCodeRequest(
            @NotBlank(message = "이메일을 입력해 주세요.") @Size(max = 255) String email,
            @NotBlank(message = "인증코드를 입력해 주세요.")
            @Pattern(regexp = "\\d{6}", message = "인증코드는 숫자 6자리입니다.") String code
    ) {
    }

    public record VerifyEmailCodeResponse(String verificationToken, long expiresInSeconds) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "이메일을 입력해 주세요.") @Size(max = 255) String email,
            @NotBlank(message = "인증코드를 입력해 주세요.")
            @Pattern(regexp = "\\d{6}", message = "인증코드는 숫자 6자리입니다.") String code,
            @NotBlank(message = "새 비밀번호를 입력해 주세요.")
            @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String newPassword
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "이메일을 입력해 주세요.") String email,
            @NotBlank(message = "비밀번호를 입력해 주세요.") String password
    ) {
    }

    /**
     * @param token    kakao/naver: 액세스 토큰, google/apple: ID 토큰(identity token)
     * @param nickname 선택. Apple 은 최초 로그인 때만 이름을 클라이언트에 주므로 앱에서 전달한다.
     */
    public record SocialLoginRequest(
            @NotBlank(message = "소셜 로그인 토큰이 필요합니다.") String token,
            @Size(max = 20) String nickname,
            // Apple 만: 로그인 때 받은 authorization code. 탈퇴 시 애플 연결 해제에 필요한 토큰을 받아 둔다
            @Size(max = 1000) String authorizationCode
    ) {
    }

    /**
     * 서버 웹 로그인이 앱 주소에 붙여 준 1회용 ticket.
     *
     * @param verifier 로그인을 시작할 때 만든 확인값의 원본. challenge 없이 시작한 예전 앱(1.1.0 이하)은 보내지 않는다
     */
    public record OAuthTicketRequest(@NotBlank(message = "ticket 이 필요합니다.") String ticket,
                                     @Size(max = 128) String verifier) {
    }

    public record RefreshRequest(@NotBlank(message = "refreshToken 이 필요합니다.") String refreshToken) {
    }

    /** pushToken 을 함께 보내면 이 기기로 가는 푸시도 멈춘다. */
    public record LogoutRequest(@NotBlank(message = "refreshToken 이 필요합니다.") String refreshToken,
                                @Size(max = 200) String pushToken) {
    }

    public record TokenResponse(
            String tokenType,
            String accessToken,
            long accessTokenExpiresIn,
            String refreshToken,
            boolean isNewUser,
            UserResponse user
    ) {
    }

    public record UserResponse(
            Long id,
            String email,
            String nickname,
            String profileImageUrl,
            AuthProvider provider,
            UserRole role,
            boolean nicknameSetupRequired,
            LocalDateTime createdAt
    ) {
        public static UserResponse from(User user) {
            return new UserResponse(user.getId(), user.getEmail(), user.getNickname(), user.getProfileImageUrl(),
                    user.getProvider(), user.getRole(), user.isNicknameSetupRequired(), user.getCreatedAt());
        }
    }

    public record AvailabilityResponse(boolean available) {
    }

    public record UpdateProfileRequest(
            @Size(min = 2, max = 20, message = "닉네임은 2~20자여야 합니다.") String nickname,
            @Size(max = 500) String profileImageUrl
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "현재 비밀번호를 입력해 주세요.") String currentPassword,
            @NotBlank(message = "새 비밀번호를 입력해 주세요.")
            @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE)
            String newPassword
    ) {
    }
}
