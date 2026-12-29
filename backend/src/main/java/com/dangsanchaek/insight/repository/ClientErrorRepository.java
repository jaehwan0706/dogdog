package com.dangsanchaek.insight.repository;

import com.dangsanchaek.insight.domain.ClientError;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ClientErrorRepository extends JpaRepository<ClientError, Long> {

    Optional<ClientError> findByFingerprint(String fingerprint);

    long countByFirstSeenAtAfter(LocalDateTime after);

    List<ClientError> findTop50ByOrderByLastSeenAtDesc();

    @Modifying
    @Query("delete from ClientError e where e.lastSeenAt < :before")
    int deleteAllBefore(LocalDateTime before);
}
