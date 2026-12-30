package com.dangsanchaek.auth.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 비밀번호 대입을 막기 위해 로그인 실패 횟수를 센다.
 * <ul>
 *   <li>같은 곳에서 같은 이메일: 가장 엄격하다. 남이 다른 곳에서 틀려도 본인은 막히지 않는다</li>
 *   <li>같은 곳에서 여러 이메일: 통신사처럼 여러 사람이 주소를 함께 쓸 수 있어 넉넉하게 둔다</li>
 *   <li>여러 곳에서 같은 이메일: 주소를 바꿔 가며 시도하는 경우만 걸리도록 가장 넉넉하게 둔다</li>
 * </ul>
 * 서버 메모리에만 두며 재시작하면 초기화된다. 서버를 여러 대로 늘리면 공용 저장소로 옮겨야 한다.
 */
@Component
public class LoginAttemptLimiter {

    static final Duration WINDOW = Duration.ofMinutes(10);
    static final int MAX_PER_EMAIL_AND_IP = 5;
    static final int MAX_PER_IP = 30;
    static final int MAX_PER_EMAIL = 100;
    private static final int MAX_KEYS = 30_000;

    private final Clock clock;
    // 오래 쓰지 않은 것부터 지워 메모리가 계속 늘지 않게 한다
    private final Map<String, Window> windows = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Window> eldest) {
            return size() > MAX_KEYS;
        }
    };

    @Autowired
    public LoginAttemptLimiter() {
        this(Clock.systemUTC());
    }

    LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    /** 비밀번호를 확인하기 전에 먼저 1회로 센다. 동시에 많이 보내도 제한을 넘길 수 없다. */
    public synchronized void begin(String email, String ip) {
        Instant now = clock.instant();
        List<Limit> limits = limits(email, ip);
        for (Limit limit : limits) {
            Window window = windows.get(limit.key());
            if (window == null) continue;
            if (!now.isBefore(window.endsAt)) {
                windows.remove(limit.key());
            } else if (window.count >= limit.max()) {
                long minutes = Math.max(1, (Duration.between(now, window.endsAt).toSeconds() + 59) / 60);
                throw new BusinessException(ErrorCode.LOGIN_TOO_MANY_ATTEMPTS,
                        "로그인을 여러 번 실패했어요. " + minutes + "분 뒤에 다시 시도해 주세요.");
            }
        }
        for (Limit limit : limits) {
            windows.computeIfAbsent(limit.key(), key -> new Window(now.plus(WINDOW))).count++;
        }
    }

    /** 비밀번호가 맞았으면 실패로 세지 않는다. */
    public synchronized void succeeded(String email, String ip) {
        List<Limit> limits = limits(email, ip);
        windows.remove(limits.getFirst().key());
        for (Limit limit : limits) {
            Window window = windows.get(limit.key());
            if (window != null && --window.count <= 0) windows.remove(limit.key());
        }
    }

    /** 비밀번호를 새로 정했으면 이 이메일로 틀린 기록을 지워 바로 로그인할 수 있게 한다. */
    public synchronized void clear(String email, String ip) {
        List<Limit> limits = limits(email, ip);
        windows.remove(limits.getFirst().key());
        windows.remove(limits.getLast().key());
    }

    private static List<Limit> limits(String email, String ip) {
        String shortEmail = email.length() > 255 ? email.substring(0, 255) : email;
        return List.of(
                new Limit("both:" + ip + "|" + shortEmail, MAX_PER_EMAIL_AND_IP),
                new Limit("ip:" + ip, MAX_PER_IP),
                new Limit("email:" + shortEmail, MAX_PER_EMAIL));
    }

    private record Limit(String key, int max) {
    }

    private static final class Window {
        private final Instant endsAt;
        private int count;

        private Window(Instant endsAt) {
            this.endsAt = endsAt;
        }
    }
}
