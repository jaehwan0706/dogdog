package com.dangsanchaek.insight.repository;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.insight.domain.UserVisit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

public interface UserVisitRepository extends JpaRepository<UserVisit, UserVisit.Key> {

    @Modifying
    @Query("delete from UserVisit v where v.userId = :userId")
    int deleteAllByUserId(Long userId);

    @Modifying
    @Query("delete from UserVisit v where v.visitDate < :before")
    int deleteAllBefore(LocalDate before);

    @Query("select min(v.visitDate) from UserVisit v")
    LocalDate findFirstDate();

    // ---- 관리자 이용 현황: from 이후 가입한 일반 회원 기준 ----
    @Query("select u from User u where u.role = com.dangsanchaek.auth.domain.UserRole.USER and u.createdAt >= :from")
    List<User> findSignedUpSince(LocalDateTime from);

    @Query("select distinct d.owner.id from Dog d where d.owner.createdAt >= :from")
    Set<Long> findDogOwnerIds(LocalDateTime from);

    @Query("""
            select distinct w.owner.id from Walk w
            where w.owner.createdAt >= :from and w.status = com.dangsanchaek.walk.domain.WalkStatus.FINISHED
              and w.distanceMeters >= 50
            """)
    Set<Long> findWalkedUserIds(LocalDateTime from);

    @Query("select v from UserVisit v where v.userId in (select u.id from User u where u.createdAt >= :from)")
    List<UserVisit> findVisitsOfUsersSince(LocalDateTime from);
}
