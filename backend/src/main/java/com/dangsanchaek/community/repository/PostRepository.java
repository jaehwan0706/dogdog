package com.dangsanchaek.community.repository;

import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostCategory;
import com.dangsanchaek.community.domain.PostTopic;
import com.dangsanchaek.community.domain.RecruitStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long> {

    /**
     * 목록: 관리자 숨김 글과 viewer 가 차단한 사용자의 글은 제외 (viewerId 가 null 이면 비로그인).
     * regionCode / cityCode 가 있으면 그 동네(행정동) / 시 글만. 동네가 없는 예전 글은 이때 빠진다.
     */
    @EntityGraph(attributePaths = "author")
    @Query("""
            select p from Post p
            where p.hidden = false
              and (:viewerId is null or p.author.id not in
                   (select b.blockedId from UserBlock b where b.blockerId = :viewerId))
              and (:regionCode is null or p.region.code = :regionCode)
              and (:cityCode is null or p.region.cityCode = :cityCode)
              and (:category is null or p.category = :category)
              and (:topic is null or p.topic = :topic)
              and (:recruitStatus is null or p.recruitStatus = :recruitStatus)
              and (:keyword is null or lower(p.title) like lower(concat('%', cast(:keyword as String), '%'))
                                    or lower(p.content) like lower(concat('%', cast(:keyword as String), '%')))
            """)
    Page<Post> search(Long viewerId, String regionCode, String cityCode, PostCategory category, PostTopic topic,
                      RecruitStatus recruitStatus, String keyword, Pageable pageable);

    /** 이 사진 key 들 중 postId 가 아닌 다른 글에 이미 붙어 있는 것이 있는지 (다른 사람 사진을 가져다 쓰지 못하게) */
    @Query("""
            select count(p) > 0 from Post p join p.imageKeys k
            where k in :keys and (:postId is null or p.id <> :postId)
            """)
    boolean existsImageKeyInOtherPost(java.util.Collection<String> keys, Long postId);

    @EntityGraph(attributePaths = "author")
    Page<Post> findByAuthorId(Long authorId, Pageable pageable);

    @EntityGraph(attributePaths = "author")
    @Query("select p from Post p where p.id = :id")
    Optional<Post> findWithAuthorById(Long id);

    /** 모집 참여 신청 시 인원 초과를 막기 위한 행 잠금 */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Post p where p.id = :id")
    Optional<Post> findByIdForUpdate(Long id);

    @Modifying
    @Query("update Post p set p.likeCount = p.likeCount + :delta where p.id = :id")
    int addLikeCount(Long id, int delta);

    @Modifying
    @Query("update Post p set p.commentCount = p.commentCount + :delta where p.id = :id")
    int addCommentCount(Long id, int delta);

    @Query("select p.likeCount from Post p where p.id = :id")
    int findLikeCount(Long id);
}
