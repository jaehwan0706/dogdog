package com.dangsanchaek.notice.repository;

import com.dangsanchaek.notice.domain.Notice;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NoticeRepository extends JpaRepository<Notice, Long> {
}
