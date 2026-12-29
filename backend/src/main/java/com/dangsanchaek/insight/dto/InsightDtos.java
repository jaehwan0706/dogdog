package com.dangsanchaek.insight.dto;

import com.dangsanchaek.insight.domain.ClientError;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class InsightDtos {

    private InsightDtos() {
    }

    public record ClientErrorRequest(
            @NotBlank @Size(max = 2000) String message,
            @Size(max = 10000) String stack,
            @Size(max = 50) String screen,
            @NotNull @Pattern(regexp = "ios|android|web") String platform,
            @NotBlank @Size(max = 20) String appVersion,
            boolean fatal
    ) {
    }

    public record ClientErrorsRequest(@NotNull @Size(max = 10) List<@NotNull @Valid ClientErrorRequest> errors) {
    }

    public record ClientErrorResponse(Long id, String message, String stack, String screen, String platform,
                                      String appVersion, boolean fatal, int occurrences,
                                      LocalDateTime firstSeenAt, LocalDateTime lastSeenAt) {
        public static ClientErrorResponse from(ClientError e) {
            return new ClientErrorResponse(e.getId(), e.getMessage(), e.getStack(), e.getScreen(), e.getPlatform(),
                    e.getAppVersion(), e.isFatal(), e.getOccurrences(), e.getFirstSeenAt(), e.getLastSeenAt());
        }
    }

    /**
     * 최근 days 일 동안 가입한 일반 회원의 이용 단계.
     *
     * @param signups          가입한 회원 (탈퇴 포함)
     * @param withdrawn        그중 탈퇴한 회원. 아래 숫자는 탈퇴하지 않은 회원만 센다
     * @param returnEligible   가입 후 14일이 지나 재방문 여부를 알 수 있는 회원
     * @param returned         그중 가입 7~13일 뒤에 다시 앱을 쓴 회원
     * @param visitTrackedFrom 방문 기록을 시작한 날 (아직 없으면 null). 이보다 일찍 재방문 기간이 시작된 회원은 returnEligible 에서 뺀다
     */
    public record UsageResponse(int days, int signups, int withdrawn, int dogRegistered, int walkCompleted,
                                int returnEligible, int returned, LocalDate visitTrackedFrom) {
    }
}
