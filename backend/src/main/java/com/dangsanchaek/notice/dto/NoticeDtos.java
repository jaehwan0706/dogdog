package com.dangsanchaek.notice.dto;

import com.dangsanchaek.notice.domain.Notice;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class NoticeDtos {

    private NoticeDtos() {
    }

    public record NoticeRequest(
            @NotBlank(message = "제목을 입력해 주세요.") @Size(max = 100, message = "제목은 100자까지 쓸 수 있어요.") String title,
            @NotBlank(message = "내용을 입력해 주세요.") @Size(max = 5000, message = "내용은 5000자까지 쓸 수 있어요.") String content) {
    }

    public record NoticeSummaryResponse(Long id, String title, LocalDateTime createdAt) {

        public static NoticeSummaryResponse from(Notice notice) {
            return new NoticeSummaryResponse(notice.getId(), notice.getTitle(), notice.getCreatedAt());
        }
    }

    public record NoticeResponse(Long id, String title, String content, LocalDateTime createdAt,
                                 LocalDateTime updatedAt) {

        public static NoticeResponse from(Notice notice) {
            return new NoticeResponse(notice.getId(), notice.getTitle(), notice.getContent(),
                    notice.getCreatedAt(), notice.getUpdatedAt());
        }
    }
}
