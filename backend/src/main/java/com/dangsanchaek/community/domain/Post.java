package com.dangsanchaek.community.domain;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.common.entity.BaseTimeEntity;
import com.dangsanchaek.dog.domain.Dog;
import com.dangsanchaek.region.domain.Region;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 커뮤니티 게시글. category 가 WALK_MATE(산책 친구 모집) / CARE_SHARE(케어 품앗이)이면 모집 필드를 사용한다.
 * like/comment 카운트는 동시성 때문에 Repository 의 원자적 UPDATE 로만 변경한다.
 */
@Getter
@Entity
@DynamicUpdate
@Table(name = "posts")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Post extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User author;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private PostCategory category;

    /** 자유게시판 말머리. FREE 가 아니면 null */
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 20)
    private PostTopic topic;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 5000)
    private String content;

    /** 첨부 사진의 저장소 key (post-images/{uuid}.jpg). 응답할 때 서명 URL 로 바꾼다. 컬럼 이름은 예전 그대로 image_url */
    @BatchSize(size = 100)
    @ElementCollection
    @CollectionTable(name = "post_images", joinColumns = @JoinColumn(name = "post_id"))
    @OrderColumn(name = "sort_order")
    @Column(name = "image_url", nullable = false, length = 500)
    private List<String> imageKeys = new ArrayList<>();

    /** 작성할 때의 작성자 동네. 이 기능 이전의 글은 null (동네 목록에 나오지 않음) */
    @Embedded
    private Region region;

    // ---- 모집(친구모집/품앗이) 전용 필드 ----
    @Column(name = "meet_at")
    private LocalDateTime meetAt;

    /** 케어 품앗이: 돌봄이 끝나는 시간 (시작은 meetAt). 이 항목 이전의 글은 null */
    @Column(name = "care_end_at")
    private LocalDateTime careEndAt;

    /** 케어 품앗이: 맡길 반려견. 반려견을 지우면 null */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "care_dog_id")
    private Dog careDog;

    @Column(name = "place_name", length = 100)
    private String placeName;

    private Double latitude;

    private Double longitude;

    @Column(name = "max_participants")
    private Integer maxParticipants;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "recruit_status", length = 20)
    private RecruitStatus recruitStatus;

    @Column(name = "participant_count", nullable = false)
    private int participantCount;

    // ---- 카운터 ----
    @Column(name = "like_count", nullable = false)
    private int likeCount;

    @Column(name = "comment_count", nullable = false)
    private int commentCount;

    /** 전국 공개 (자유게시판만). 아니면 작성자 동네 범위 안에서만 보인다 */
    @Column(nullable = false)
    private boolean nationwide;

    /** 관리자 숨김: 목록에서 빠지고 작성자 본인만 상세를 볼 수 있다. */
    @Column(nullable = false)
    private boolean hidden;

    @Builder
    private Post(User author, Region region, PostCategory category, PostTopic topic, String title, String content,
                 List<String> imageKeys, LocalDateTime meetAt, String placeName, Double latitude, Double longitude, Integer maxParticipants,
                 LocalDateTime careEndAt, Dog careDog, boolean nationwide) {
        this.author = author;
        this.region = region == null ? null : region.copy();
        this.category = category;
        this.topic = category == PostCategory.FREE ? (topic == null ? PostTopic.DAILY : topic) : null;
        this.nationwide = category == PostCategory.FREE && nationwide;
        this.title = title;
        this.content = content;
        if (imageKeys != null) this.imageKeys.addAll(imageKeys);
        if (category.isRecruit()) {
            this.meetAt = meetAt;
            this.placeName = placeName;
            this.latitude = latitude;
            this.longitude = longitude;
            this.maxParticipants = maxParticipants;
            this.recruitStatus = RecruitStatus.OPEN;
            this.careEndAt = careEndAt;
            this.careDog = careDog;
        }
    }

    public boolean isWrittenBy(Long userId) {
        return author.getId().equals(userId);
    }

    public boolean isRecruit() {
        return category.isRecruit();
    }

    public boolean isFull() {
        return maxParticipants != null && participantCount >= maxParticipants;
    }

    public void changeHidden(boolean hidden) { this.hidden = hidden; }

    /** 자유게시판 글만 말머리를 바꿀 수 있다 (다른 카테고리는 무시) */
    public void changeTopic(PostTopic topic) {
        if (category == PostCategory.FREE && topic != null) this.topic = topic;
    }

    /** 자유게시판 글만 공개 범위를 바꿀 수 있다 (다른 카테고리는 무시) */
    public void changeNationwide(Boolean nationwide) {
        if (category == PostCategory.FREE && nationwide != null) this.nationwide = nationwide;
    }

    public void changeTitle(String title) { this.title = title; }

    public void changeContent(String content) { this.content = content; }

    public void replaceImages(List<String> imageKeys) {
        this.imageKeys.clear();
        this.imageKeys.addAll(imageKeys);
    }

    public void changeMeetAt(LocalDateTime meetAt) { this.meetAt = meetAt; }

    public void changeCareEndAt(LocalDateTime careEndAt) { this.careEndAt = careEndAt; }
    public void changeCareDog(Dog careDog) { this.careDog = careDog; }

    public void changePlace(String placeName, Double latitude, Double longitude) {
        if (placeName != null) this.placeName = placeName;
        if (latitude != null) this.latitude = latitude;
        if (longitude != null) this.longitude = longitude;
    }

    public void changeMaxParticipants(int maxParticipants) { this.maxParticipants = maxParticipants; }

    public void changeRecruitStatus(RecruitStatus status) { this.recruitStatus = status; }

    public void increaseParticipantCount() { this.participantCount++; }

    public void decreaseParticipantCount() { this.participantCount = Math.max(0, participantCount - 1); }
}
