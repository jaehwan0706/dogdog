package com.dangsanchaek.notice.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.common.response.PageResponse;
import com.dangsanchaek.notice.domain.Notice;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeRequest;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeResponse;
import com.dangsanchaek.notice.dto.NoticeDtos.NoticeSummaryResponse;
import com.dangsanchaek.notice.repository.NoticeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoticeService {

    private final NoticeRepository noticeRepository;

    /** 최신순 */
    public PageResponse<NoticeSummaryResponse> getNotices(int page, int size) {
        return PageResponse.of(noticeRepository.findAll(PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100),
                Sort.by(Sort.Direction.DESC, "id"))), NoticeSummaryResponse::from);
    }

    public NoticeResponse getNotice(Long id) {
        return NoticeResponse.from(find(id));
    }

    @Transactional
    public NoticeResponse create(NoticeRequest request) {
        return NoticeResponse.from(noticeRepository.save(new Notice(request.title(), request.content())));
    }

    @Transactional
    public NoticeResponse update(Long id, NoticeRequest request) {
        Notice notice = find(id);
        notice.change(request.title(), request.content());
        return NoticeResponse.from(noticeRepository.saveAndFlush(notice));
    }

    @Transactional
    public void delete(Long id) {
        noticeRepository.delete(find(id));
    }

    private Notice find(Long id) {
        return noticeRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.NOTICE_NOT_FOUND));
    }
}
