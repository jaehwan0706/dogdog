package com.dangsanchaek.notice.controller;

import com.dangsanchaek.common.response.PageResponse;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeRequest;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeResponse;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeSummaryResponse;
import com.dangsanchaek.notice.service.NoticeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 공지: 읽기는 모든 회원, 쓰기·수정·삭제는 관리자만 (/admin/** 는 ADMIN 만 허용) */
@RestController
@RequiredArgsConstructor
public class NoticeController {

    private final NoticeService noticeService;

    @GetMapping("/notices")
    public PageResponse<NoticeSummaryResponse> notices(@RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "20") int size) {
        return noticeService.getNotices(page, size);
    }

    @GetMapping("/notices/{noticeId}")
    public NoticeResponse notice(@PathVariable Long noticeId) {
        return noticeService.getNotice(noticeId);
    }

    @PostMapping("/admin/notices")
    @ResponseStatus(HttpStatus.CREATED)
    public NoticeResponse create(@Valid @RequestBody NoticeRequest request) {
        return noticeService.create(request);
    }

    @PutMapping("/admin/notices/{noticeId}")
    public NoticeResponse update(@PathVariable Long noticeId, @Valid @RequestBody NoticeRequest request) {
        return noticeService.update(noticeId, request);
    }

    @DeleteMapping("/admin/notices/{noticeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long noticeId) {
        noticeService.delete(noticeId);
    }
}
