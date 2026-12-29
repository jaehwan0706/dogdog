package com.dangsanchaek.push.repository;

import com.dangsanchaek.push.domain.PushToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PushTokenRepository extends JpaRepository<PushToken, Long> {

    Optional<PushToken> findByToken(String token);

    List<PushToken> findAllByUserIdOrderByUpdatedAtDesc(Long userId);

    @Transactional
    @Modifying
    @Query("delete from PushToken t where t.token in :tokens")
    int deleteAllByTokens(Collection<String> tokens);

    @Modifying
    @Query("delete from PushToken t where t.token = :token and t.userId = :userId")
    int deleteByTokenAndUserId(String token, Long userId);

    @Modifying
    @Query("delete from PushToken t where t.userId = :userId")
    int deleteAllByUserId(Long userId);
}
