package com.dangsanchaek.community.repository;

import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostCategory;
import com.dangsanchaek.community.domain.PostTopic;
import com.dangsanchaek.community.domain.RecruitStatus;
import com.dangsanchaek.moderation.domain.UserBlock;
import jakarta.persistence.LockModeType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long>, JpaSpecificationExecutor<Post> {

    /**
     * 목록: 관리자 숨김 글과 viewer 가 차단한 사용자의 글은 제외 (viewerId 가 null 이면 비로그인).
     * regionCode / cityCode / regionCodes 가 있으면 그 동네(행정동) / 시 / 동네 목록(반경 안) 글만.
     * 동네가 없는 예전 글은 이때 빠진다.
     */
    // 선택하지 않은 필터는 쿼리에 넣지 않는다. PostgreSQL에서 타입이 없는 NULL
    // 파라미터의 IS NULL 비교로 목록 조회가 실패하는 문제를 피한다.
    default Page<Post> search(Long viewerId, String regionCode, String cityCode, List<String> regionCodes,
                             PostCategory category, PostTopic topic, RecruitStatus recruitStatus, String keyword,
                             Pageable pageable) {
        return findAll((root, query, cb) -> {
            List<Predicate> filters = new ArrayList<>();
            filters.add(cb.isFalse(root.get("hidden")));
            if (viewerId != null) {
                var blocked = query.subquery(Long.class);
                var block = blocked.from(UserBlock.class);
                blocked.select(block.get("blockedId")).where(cb.equal(block.get("blockerId"), viewerId));
                filters.add(cb.not(root.get("author").get("id").in(blocked)));
            }
            if (regionCode != null) filters.add(cb.equal(root.get("region").get("code"), regionCode));
            if (cityCode != null) filters.add(cb.equal(root.get("region").get("cityCode"), cityCode));
            if (regionCodes != null) filters.add(root.get("region").get("code").in(regionCodes));
            if (category != null) filters.add(cb.equal(root.get("category"), category));
            if (topic != null) filters.add(cb.equal(root.get("topic"), topic));
            // 약속 시간이 지난 글은 마감으로 본다 (Post.getRecruitStatus 와 같은 기준)
            if (recruitStatus == RecruitStatus.OPEN) {
                filters.add(cb.equal(root.get("recruitStatus"), RecruitStatus.OPEN));
                filters.add(cb.greaterThan(root.<LocalDateTime>get("meetAt"), LocalDateTime.now()));
            } else if (recruitStatus == RecruitStatus.CLOSED) {
                filters.add(cb.or(cb.equal(root.get("recruitStatus"), RecruitStatus.CLOSED),
                        cb.lessThanOrEqualTo(root.<LocalDateTime>get("meetAt"), LocalDateTime.now())));
            }
            if (keyword != null) {
                String pattern = "%" + keyword.toLowerCase(Locale.ROOT) + "%";
                filters.add(cb.or(cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("content")), pattern)));
            }
            return cb.and(filters.toArray(Predicate[]::new));
        }, pageable);
    }

    /** 관리자 목록: 숨긴 글과 차단한 회원의 글까지 전부. keyword 는 제목·내용·작성자 닉네임에서 찾는다 */
    default Page<Post> searchForAdmin(String keyword, Pageable pageable) {
        return findAll((root, query, cb) -> {
            if (keyword == null) return cb.conjunction();
            String pattern = "%" + keyword.toLowerCase(Locale.ROOT) + "%";
            return cb.or(cb.like(cb.lower(root.get("title")), pattern),
                    cb.like(cb.lower(root.get("content")), pattern),
                    cb.like(cb.lower(root.get("author").get("nickname")), pattern));
        }, pageable);
    }

    @Override
    @EntityGraph(attributePaths = "author")
    Page<Post> findAll(Specification<Post> spec, Pageable pageable);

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
