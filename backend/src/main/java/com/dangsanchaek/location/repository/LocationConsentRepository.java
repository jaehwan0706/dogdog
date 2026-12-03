package com.dangsanchaek.location.repository;

import com.dangsanchaek.location.domain.LocationConsent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface LocationConsentRepository extends JpaRepository<LocationConsent, Long> {

    Optional<LocationConsent> findFirstByUserIdOrderByIdDesc(Long userId);

    @Modifying
    @Query("delete from LocationConsent c where c.userId = :userId")
    int deleteAllByUserId(Long userId);
}
