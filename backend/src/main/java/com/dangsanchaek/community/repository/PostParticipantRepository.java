package com.dangsanchaek.community.repository;

import com.dangsanchaek.community.domain.PostParticipant;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface PostParticipantRepository extends JpaRepository<PostParticipant, Long> {

    boolean existsByPostIdAndUserId(Long postId, Long userId);

    Optional<PostParticipant> findByPostIdAndUserId(Long postId, Long userId);

    @EntityGraph(attributePaths = "user")
    List<PostParticipant> findAllByPostIdOrderByIdAsc(Long postId);

    @Query("select p.postId from PostParticipant p where p.user.id = :userId and p.postId in :postIds")
    Set<Long> findJoinedPostIds(Long userId, Collection<Long> postIds);
}
