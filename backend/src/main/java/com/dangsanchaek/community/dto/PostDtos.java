package com.dangsanchaek.community.dto;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.community.domain.Comment;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostCategory;
import com.dangsanchaek.community.domain.PostParticipant;
import com.dangsanchaek.community.domain.PostTopic;
import com.dangsanchaek.community.domain.RecruitStatus;
import com.dangsanchaek.dog.domain.Dog;
import com.dangsanchaek.region.dto.RegionDtos.PostRegionResponse;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.function.UnaryOperator;

public final class PostDtos {

    private PostDtos() {
    }

    // ===================== 요청 =====================

    /**
     * category 가 WALK_MATE / CARE_SHARE 이면 meetAt, maxParticipants 필수.
     */
    public record PostCreateRequest(
            @NotNull(message = "카테고리를 선택해 주세요. (FREE, WALK_MATE, CARE_SHARE)") PostCategory category,
            /** 자유게시판 말머리 (DAILY, QUESTION, INFO, BRAG). 생략하면 DAILY, 다른 카테고리는 무시 */
            PostTopic topic,
            @NotBlank(message = "제목을 입력해 주세요.") @Size(max = 100, message = "제목은 100자 이하여야 합니다.") String title,
            @NotBlank(message = "내용을 입력해 주세요.") @Size(max = 5000, message = "내용은 5000자 이하여야 합니다.") String content,
            /** POST /posts/images 로 올리고 받은 key (순서대로 보여준다) */
            @Size(max = 10, message = "사진은 최대 10장까지 첨부할 수 있습니다.") List<@NotBlank @Size(max = 500) String> imageKeys,
            LocalDateTime meetAt,
            @Size(max = 100) String placeName,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            @Min(value = 1, message = "모집 인원은 1명 이상이어야 합니다.") @Max(value = 50) Integer maxParticipants,
            /** 케어 품앗이: 돌봄이 끝나는 시간 (시작은 meetAt) */
            LocalDateTime careEndAt,
            /** 케어 품앗이: 맡길 내 반려견. 글을 보는 사람에게 이름·견종·몸무게가 보인다 */
            Long careDogId,
            /** 케어 품앗이(CARE_SHARE) 글은 면책 동의(true)가 필요 */
            Boolean liabilityAgreed
    ) {
    }

    /** 모집 참여 신청. 케어 품앗이(CARE_SHARE)는 면책 동의(true)가 필요 */
    public record JoinRequest(Boolean liabilityAgreed) {
    }

    /** 부분 수정: null 인 필드는 변경하지 않는다. 카테고리는 변경 불가. */
    public record PostUpdateRequest(
            /** 자유게시판 글의 말머리 변경 */
            PostTopic topic,
            @Size(min = 1, max = 100) String title,
            @Size(min = 1, max = 5000) String content,
            /** 보내면 사진 목록 전체를 이 순서로 바꾼다 (기존 사진은 상세의 imageKeys 를 그대로 보내면 유지) */
            @Size(max = 10, message = "사진은 최대 10장까지 첨부할 수 있습니다.") List<@NotBlank @Size(max = 500) String> imageKeys,
            LocalDateTime meetAt,
            @Size(max = 100) String placeName,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            @Min(1) @Max(50) Integer maxParticipants,
            LocalDateTime careEndAt,
            Long careDogId
    ) {
    }

    public record RecruitStatusRequest(@NotNull(message = "status 는 OPEN 또는 CLOSED 입니다.") RecruitStatus status) {
    }

    public record CommentCreateRequest(
            @NotBlank(message = "댓글 내용을 입력해 주세요.") @Size(max = 500, message = "댓글은 500자 이하여야 합니다.") String content,
            Long parentId
    ) {
    }

    public record CommentUpdateRequest(
            @NotBlank(message = "댓글 내용을 입력해 주세요.") @Size(max = 500) String content
    ) {
    }

    // ===================== 응답 =====================

    public record AuthorResponse(Long id, String nickname, String profileImageUrl) {
        public static AuthorResponse from(User user) {
            return new AuthorResponse(user.getId(), user.getNickname(), user.getProfileImageUrl());
        }
    }

    /** 맡길 반려견 소개. 생일·사진은 내려주지 않는다 */
    public record CareDogResponse(Long id, String name, String breed, BigDecimal weightKg) {
        static CareDogResponse from(Dog dog) {
            return dog == null ? null : new CareDogResponse(dog.getId(), dog.getName(), dog.getBreed(), dog.getWeightKg());
        }
    }

    /** placeHidden: 다른 지역 회원이라 약속 장소(이름·좌표)를 가렸는지. 참여를 신청하면 보인다 */
    public record RecruitInfo(LocalDateTime meetAt, String placeName, Double latitude, Double longitude, boolean placeHidden,
                              Integer maxParticipants, int participantCount, RecruitStatus status,
                              LocalDateTime careEndAt, CareDogResponse careDog) {
        static RecruitInfo from(Post post, boolean placeVisible) {
            if (!post.isRecruit()) return null;
            boolean hasPlace = post.getPlaceName() != null || post.getLatitude() != null;
            return new RecruitInfo(post.getMeetAt(), placeVisible ? post.getPlaceName() : null,
                    placeVisible ? post.getLatitude() : null, placeVisible ? post.getLongitude() : null, hasPlace && !placeVisible,
                    post.getMaxParticipants(), post.getParticipantCount(), post.getRecruitStatus(),
                    post.getCareEndAt(), CareDogResponse.from(post.getCareDog()));
        }
    }

    /** 사진 업로드 결과. key 는 글쓰기·수정 요청의 imageKeys 에, url 은 미리보기에 쓴다 */
    public record PostImageResponse(String key, String url) {
    }

    public record PostSummaryResponse(
            Long id,
            PostCategory category,
            PostTopic topic,
            PostRegionResponse region,
            /** 보는 회원의 동네와 가까운 글인지 */
            boolean nearby,
            String title,
            String contentPreview,
            String thumbnailUrl,
            AuthorResponse author,
            int likeCount,
            int commentCount,
            boolean likedByMe,
            boolean hidden,
            RecruitInfo recruit,
            LocalDateTime createdAt
    ) {
        public static PostSummaryResponse of(Post post, boolean likedByMe, boolean nearby, boolean placeVisible, UnaryOperator<String> imageUrl) {
            String content = post.getContent();
            String preview = content.length() > 100 ? content.substring(0, 100) + "…" : content;
            String thumbnail = post.getImageKeys().isEmpty() ? null : imageUrl.apply(post.getImageKeys().getFirst());
            return new PostSummaryResponse(post.getId(), post.getCategory(), post.getTopic(), PostRegionResponse.from(post.getRegion()), nearby,
                    post.getTitle(), preview, thumbnail,
                    AuthorResponse.from(post.getAuthor()), post.getLikeCount(), post.getCommentCount(), likedByMe,
                    post.isHidden(), RecruitInfo.from(post, placeVisible), post.getCreatedAt());
        }
    }

    public record PostDetailResponse(
            Long id,
            PostCategory category,
            PostTopic topic,
            PostRegionResponse region,
            /** 보는 회원의 동네와 가까운 글인지 */
            boolean nearby,
            String title,
            String content,
            /** 서명 URL (일정 시간만 유효) */
            List<String> imageUrls,
            /** 수정할 때 그대로 돌려보내는 사진 key (imageUrls 와 같은 순서) */
            List<String> imageKeys,
            AuthorResponse author,
            int likeCount,
            int commentCount,
            boolean likedByMe,
            boolean mine,
            boolean participating,
            boolean hidden,
            RecruitInfo recruit,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static PostDetailResponse of(Post post, boolean likedByMe, boolean mine, boolean participating,
                                            boolean nearby, boolean placeVisible, UnaryOperator<String> imageUrl) {
            List<String> keys = List.copyOf(post.getImageKeys());
            return new PostDetailResponse(post.getId(), post.getCategory(), post.getTopic(), PostRegionResponse.from(post.getRegion()), nearby,
                    post.getTitle(), post.getContent(), keys.stream().map(imageUrl).toList(), keys,
                    AuthorResponse.from(post.getAuthor()), post.getLikeCount(),
                    post.getCommentCount(), likedByMe, mine, participating, post.isHidden(), RecruitInfo.from(post, placeVisible),
                    post.getCreatedAt(), post.getUpdatedAt());
        }
    }

    public record LikeResponse(Long postId, boolean liked, int likeCount) {
    }

    public record ParticipantResponse(Long userId, String nickname, String profileImageUrl, LocalDateTime joinedAt) {
        public static ParticipantResponse from(PostParticipant p) {
            return new ParticipantResponse(p.getUser().getId(), p.getUser().getNickname(),
                    p.getUser().getProfileImageUrl(), p.getCreatedAt());
        }
    }

    public record ParticipationResponse(Long postId, boolean participating, int participantCount,
                                        Integer maxParticipants, RecruitStatus status) {
        public static ParticipationResponse of(Post post, boolean participating) {
            return new ParticipationResponse(post.getId(), participating, post.getParticipantCount(),
                    post.getMaxParticipants(), post.getRecruitStatus());
        }
    }

    public record CommentResponse(
            Long id,
            Long parentId,
            String content,
            AuthorResponse author,
            boolean deleted,
            boolean hidden,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            List<CommentResponse> replies
    ) {
        public static CommentResponse of(Comment c, List<CommentResponse> replies) {
            Long parentId = c.getParent() == null ? null : c.getParent().getId();
            if (c.isDeleted()) {
                return new CommentResponse(c.getId(), parentId, "삭제된 댓글입니다.", null, true, false,
                        c.getCreatedAt(), c.getUpdatedAt(), replies);
            }
            if (c.isHidden()) {
                return new CommentResponse(c.getId(), parentId, "관리자에 의해 숨겨진 댓글입니다.", null, false, true,
                        c.getCreatedAt(), c.getUpdatedAt(), replies);
            }
            return new CommentResponse(c.getId(), parentId, c.getContent(), AuthorResponse.from(c.getAuthor()), false, false,
                    c.getCreatedAt(), c.getUpdatedAt(), replies);
        }
    }
}
