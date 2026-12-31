package com.dangsanchaek.course.repository;

import com.dangsanchaek.course.domain.ParkFavorite;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ParkFavoriteRepository extends JpaRepository<ParkFavorite, Long> {

    boolean existsByUserIdAndParkId(Long userId, Long parkId);

    long countByUserId(Long userId);

    /** 최근에 추가한 것부터 */
    @EntityGraph(attributePaths = "park")
    List<ParkFavorite> findAllByUserIdOrderByIdDesc(Long userId);

    @Modifying
    @Query("delete from ParkFavorite f where f.userId = :userId and f.park.id = :parkId")
    int deleteByUserIdAndParkId(Long userId, Long parkId);

    @Modifying
    @Query("delete from ParkFavorite f where f.userId = :userId")
    int deleteAllByUserId(Long userId);
}
