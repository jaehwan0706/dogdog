package com.dangsanchaek;

import com.dangsanchaek.auth.domain.AuthProvider;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.auth.service.AuthService;
import com.dangsanchaek.auth.service.UserService;
import com.dangsanchaek.auth.service.oauth.KakaoWebClient;
import com.dangsanchaek.auth.service.social.GoogleRevokeClient;
import com.dangsanchaek.auth.service.social.KakaoUnlinkClient;
import com.dangsanchaek.config.properties.OAuthWebProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** 탈퇴하면 카카오·구글 연결을 끊고 provider 정보를 지운다. 다시 로그인하면 새 회원이다. */
@SpringBootTest
@ActiveProfiles("test")
class SocialUnlinkFlowTest {

    @Autowired
    AuthService authService;
    @Autowired
    UserService userService;
    @Autowired
    UserRepository userRepository;
    @MockitoBean
    KakaoUnlinkClient kakao;
    @MockitoBean
    GoogleRevokeClient google;

    @Test
    void 카카오_탈퇴() {
        String id = UUID.randomUUID().toString();
        Long userId = authService.loginWithSocialToken(AuthProvider.KAKAO, "mock:" + id, null).user().id();
        userService.withdraw(userId);
        verify(kakao).unlink(id);
        verify(google, never()).revoke(anyString());
        User deleted = userRepository.findById(userId).orElseThrow();
        assertThat(deleted.getProvider()).isNull();
        assertThat(deleted.getProviderId()).isNull();

        var again = authService.loginWithSocialToken(AuthProvider.KAKAO, "mock:" + id, null);
        assertThat(again.isNewUser()).isTrue();
        assertThat(again.user().id()).isNotEqualTo(userId);
    }

    @Test
    void 구글_탈퇴는_보관한_토큰을_취소한다() {
        String id = UUID.randomUUID().toString();
        Long userId = authService.loginWithSocialToken(AuthProvider.GOOGLE, "mock:" + id, "g-refresh").user().id();
        // 다음 로그인에는 토큰이 오지 않아도 처음 받은 것을 유지한다
        authService.loginWithSocialToken(AuthProvider.GOOGLE, "mock:" + id, null);
        userService.withdraw(userId);
        verify(google).revoke("g-refresh");
        verify(kakao, never()).unlink(anyString());
        assertThat(userRepository.findById(userId).orElseThrow().getGoogleRefreshToken()).isNull();
    }

    @Test
    void 카카오_로그인은_항상_로그인_화면을_보여준다() {
        var client = new KakaoWebClient(new OAuthWebProperties("http://x", null,
                new OAuthWebProperties.Client("id", null), null, null));
        assertThat(client.authorizeUrl("http://x/cb", "s")).contains("prompt=login");
    }
}
