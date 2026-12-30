package com.dangsanchaek.auth.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

class LoginAttemptLimiterTest {

    private Instant now = Instant.parse("2027-01-01T00:00:00Z");
    private final LoginAttemptLimiter limiter = new LoginAttemptLimiter(new Clock() {
        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    });

    @Test
    void 다섯_번_틀리면_막고_10분_뒤에_풀린다() {
        for (int i = 0; i < 5; i++) limiter.begin("a@test.dev", "1.1.1.1");
        assertBlocked("a@test.dev", "1.1.1.1", "10분 뒤");
        now = now.plus(Duration.ofMinutes(9));
        assertBlocked("a@test.dev", "1.1.1.1", "1분 뒤");
        now = now.plus(Duration.ofMinutes(1));
        assertAllowed("a@test.dev", "1.1.1.1");
    }

    @Test
    void 남이_틀려도_다른_곳에_있는_본인은_막히지_않는다() {
        for (int i = 0; i < 5; i++) limiter.begin("a@test.dev", "6.6.6.6");
        assertBlocked("a@test.dev", "6.6.6.6", "분 뒤");
        assertAllowed("a@test.dev", "1.1.1.1");
    }

    @Test
    void 성공하면_실패_횟수가_지워지고_주소_제한에도_세지_않는다() {
        for (int i = 0; i < 200; i++) {
            limiter.begin("a@test.dev", "1.1.1.1");
            limiter.succeeded("a@test.dev", "1.1.1.1");
        }
        for (int i = 0; i < 4; i++) limiter.begin("a@test.dev", "1.1.1.1");
        limiter.begin("a@test.dev", "1.1.1.1");
        limiter.succeeded("a@test.dev", "1.1.1.1");
        assertAllowed("a@test.dev", "1.1.1.1");
    }

    @Test
    void 이메일이나_주소를_바꿔_가며_시도해도_막는다() {
        for (int i = 0; i < 30; i++) limiter.begin("user" + i + "@test.dev", "1.1.1.1");
        assertBlocked("other@test.dev", "1.1.1.1", "분 뒤");
        for (int i = 0; i < 100; i++) limiter.begin("b@test.dev", "2.2.2." + i);
        assertBlocked("b@test.dev", "3.3.3.3", "분 뒤");
    }

    private void assertAllowed(String email, String ip) {
        assertThatCode(() -> limiter.begin(email, ip)).doesNotThrowAnyException();
    }

    private void assertBlocked(String email, String ip, String message) {
        BusinessException e = catchThrowableOfType(BusinessException.class, () -> limiter.begin(email, ip));
        assertThat(e.getErrorCode()).isEqualTo(ErrorCode.LOGIN_TOO_MANY_ATTEMPTS);
        assertThat(e.getMessage()).contains(message);
    }
}
