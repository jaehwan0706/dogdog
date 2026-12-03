package com.dangsanchaek.auth.repository;

import com.dangsanchaek.auth.domain.EmailVerification;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Optional;

public interface EmailVerificationRepository extends JpaRepository<EmailVerification, Long> {

    Optional<EmailVerification> findFirstByEmailHashOrderByIdDesc(String emailHash);

    /** 코드 확인용. 동시에 여러 번 시도해 실패 횟수 제한을 피하지 못하도록 줄을 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from EmailVerification v where v.id = :id")
    Optional<EmailVerification> findByIdForUpdate(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<EmailVerification> findByTokenHash(String tokenHash);

    long countByEmailHashAndCreatedAtGreaterThanEqual(String emailHash, LocalDateTime from);

    @Modifying
    @Query("delete from EmailVerification v where v.createdAt < :before")
    int deleteCreatedBefore(LocalDateTime before);
}
