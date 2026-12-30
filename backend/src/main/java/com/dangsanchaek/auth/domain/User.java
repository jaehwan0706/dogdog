package com.dangsanchaek.auth.domain;

import com.dangsanchaek.common.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Getter
@Entity
@Table(name = "users")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 이메일 가입은 필수, 소셜 가입은 제공될 때만 저장. 탈퇴 시 null 로 비식별화. */
    @Column(length = 255, unique = true)
    private String email;

    /** 이메일 소유를 확인했는지. 소셜 이메일은 소셜 서비스가 확인한 것만 저장하므로 있으면 true */
    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified;

    /** 소셜 로그인 계정은 null */
    @Column(name = "password_hash", length = 255)
    private String passwordHash;

    @Column(nullable = false, unique = true, length = 20)
    private String nickname;

    @Column(name = "nickname_setup_required", nullable = false)
    private boolean nicknameSetupRequired;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 20)
    private AuthProvider provider;   // 탈퇴하면 null

    /** 소셜 서비스의 회원 고유 ID (Kakao id, Google/Apple sub, Naver id). LOCAL 은 null */
    @Column(name = "provider_id", length = 255)
    private String providerId;

    /** Apple 로그인 회원의 Apple refresh token. 탈퇴 시 애플 쪽 연결을 끊는 데 쓴다. 그 외 로그인은 null */
    @Column(name = "apple_refresh_token", length = 500)
    private String appleRefreshToken;

    /** Google 로그인 회원의 Google refresh token. 탈퇴 시 구글 쪽 연결을 끊는 데 쓴다. 그 외 로그인은 null */
    @Column(name = "google_refresh_token", length = 1000)
    private String googleRefreshToken;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private UserRole role;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private UserStatus status;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    private User(String email, String passwordHash, String nickname, String profileImageUrl,
                 AuthProvider provider, String providerId, UserRole role, boolean nicknameSetupRequired,
                 boolean emailVerified) {
        this.email = email;
        this.emailVerified = emailVerified;
        this.passwordHash = passwordHash;
        this.nickname = nickname;
        this.nicknameSetupRequired = nicknameSetupRequired;
        this.profileImageUrl = profileImageUrl;
        this.provider = provider;
        this.providerId = providerId;
        this.role = role;
        this.status = UserStatus.ACTIVE;
    }

    public static User createLocal(String email, String passwordHash, String nickname, UserRole role,
                                   boolean nicknameSetupRequired, boolean emailVerified) {
        return new User(email, passwordHash, nickname, null, AuthProvider.LOCAL, null, role, nicknameSetupRequired,
                emailVerified);
    }

    public static User createSocial(AuthProvider provider, String providerId, String email, String nickname,
                                    String profileImageUrl) {
        return new User(email, null, nickname, profileImageUrl, provider, providerId, UserRole.USER, true,
                email != null);
    }

    public boolean isActive() {
        return status == UserStatus.ACTIVE;
    }

    public boolean isLocal() {
        return provider == AuthProvider.LOCAL;
    }

    public boolean isAdmin() {
        return role == UserRole.ADMIN;
    }

    public boolean isSuspended() {
        return status == UserStatus.SUSPENDED;
    }

    /** 관리자 이용정지/해제. 탈퇴 회원에는 적용하지 않는다(서비스에서 검사). */
    public void suspend() {
        this.status = UserStatus.SUSPENDED;
    }

    public void unsuspend() {
        this.status = UserStatus.ACTIVE;
    }

    public void changeNickname(String nickname) {
        this.nickname = nickname;
        this.nicknameSetupRequired = false;
    }

    public void changeProfileImage(String profileImageUrl) {
        this.profileImageUrl = profileImageUrl;
    }

    public void changePassword(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    /** 메일로 받은 코드로 비밀번호를 새로 정했다. 이메일 소유도 함께 확인된 것이다. */
    public void resetPassword(String passwordHash) {
        this.passwordHash = passwordHash;
        this.emailVerified = true;
    }

    /** Apple 로그인 시 받은 Apple refresh token 을 보관한다 (탈퇴 시 애플 쪽 연결 해제용). */
    public void linkAppleRefreshToken(String appleRefreshToken) {
        this.appleRefreshToken = appleRefreshToken;
    }

    public void linkGoogleRefreshToken(String googleRefreshToken) {
        this.googleRefreshToken = googleRefreshToken;
    }

    /** 회원 탈퇴: 개인정보를 비식별화하고 상태만 남긴다. (게시글/댓글 작성자 표시는 "탈퇴회원_{id}") */
    public void withdraw() {
        this.status = UserStatus.DELETED;
        this.deletedAt = LocalDateTime.now();
        this.email = null;
        this.emailVerified = false;
        this.passwordHash = null;
        this.provider = null;
        this.providerId = null;
        this.profileImageUrl = null;
        this.appleRefreshToken = null;
        this.googleRefreshToken = null;
        this.nickname = "탈퇴회원_" + id;
        this.nicknameSetupRequired = false;
    }
}
