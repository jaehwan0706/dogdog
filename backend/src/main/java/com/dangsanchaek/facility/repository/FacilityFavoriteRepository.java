package com.dangsanchaek.facility.repository;

import com.dangsanchaek.facility.domain.FacilityFavorite;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface FacilityFavoriteRepository extends JpaRepository<FacilityFavorite, Long> {

    boolean existsByUserIdAndFacilityId(Long userId, Long facilityId);

    long countByUserId(Long userId);

    /** 최근에 추가한 것부터 */
    @EntityGraph(attributePaths = "facility")
    List<FacilityFavorite> findAllByUserIdOrderByIdDesc(Long userId);

    @Modifying
    @Query("delete from FacilityFavorite f where f.userId = :userId and f.facility.id = :facilityId")
    int deleteByUserIdAndFacilityId(Long userId, Long facilityId);

    @Modifying
    @Query("delete from FacilityFavorite f where f.userId = :userId")
    int deleteAllByUserId(Long userId);
}
