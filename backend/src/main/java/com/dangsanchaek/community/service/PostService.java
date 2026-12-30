package com.dangsanchaek.community.service;

import com.dangsanchaek.moderation.service.ContentFilter;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.common.response.PageResponse;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostCategory;
import com.dangsanchaek.community.domain.PostRegionScope;
import com.dangsanchaek.community.domain.PostTopic;
import com.dangsanchaek.community.domain.RecruitStatus;
import com.dangsanchaek.community.dto.PostDtos.PostCreateRequest;
import com.dangsanchaek.community.dto.PostDtos.PostDetailResponse;
import com.dangsanchaek.community.dto.PostDtos.PostImageResponse;
import com.dangsanchaek.community.dto.PostDtos.PostSummaryResponse;
import com.dangsanchaek.community.dto.PostDtos.PostUpdateRequest;
import com.dangsanchaek.community.repository.PostLikeRepository;
import com.dangsanchaek.community.repository.PostParticipantRepository;
import com.dangsanchaek.community.repository.PostRepository;
import com.dangsanchaek.infra.service.FileStorage;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.service.RegionDirectory;
import com.dangsanchaek.region.service.UserRegionService;
import com.dangsanchaek.dog.domain.Dog;
import com.dangsanchaek.dog.repository.DogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PostService {

    private final PostRepository postRepository;
    private final PostLikeRepository postLikeRepository;
    private final PostParticipantRepository participantRepository;
    private final UserReader userReader;
    private final UserRegionService userRegionService;
    private final RegionDirectory regionDirectory;
    private final FileStorage fileStorage;
    private final PostAccessPolicy accessPolicy;
    private final ContentFilter contentFilter;
    private final DogRepository dogRepository;

    static final String IMAGE_DIRECTORY = "post-images";
    private static final Pattern IMAGE_KEY = Pattern.compile(IMAGE_DIRECTORY + "/[0-9a-f-]{36}\\.(jpg|png|webp|heic)");

    /**
     * 게시글 사진 업로드. 글을 등록(수정)할 때 받은 key 를 imageKeys 로 보낸다.
     * 글에 붙지 않은 사진은 남지만 key 를 아는 사람이 올린 사람뿐이라 다른 글에 쓰일 수 없다.
     */
    public PostImageResponse uploadImage(Long userId, MultipartFile image) {
        userReader.getActiveUser(userId);
        String key = fileStorage.saveImage(IMAGE_DIRECTORY, image);
        return new PostImageResponse(key, fileStorage.signedUrl(key));
    }

    @Transactional
    public PostDetailResponse create(Long userId, PostCreateRequest request) {
        User author = userReader.getActiveUser(userId);
        contentFilter.check(request.title(), request.content(), request.placeName());
        // 글은 작성자의 동네로 올라간다. 동네를 설정하지 않았으면 글을 쓸 수 없다
        Region region = userRegionService.findRegion(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REGION_REQUIRED));
        List<String> imageKeys = request.imageKeys() == null ? List.of() : request.imageKeys();
        validateNewImageKeys(imageKeys, null, Set.of());
        if (request.category().isRecruit()) {
            validateRecruitFields(request.meetAt(), request.maxParticipants());
        }
        boolean careShare = request.category() == PostCategory.CARE_SHARE;
        if (careShare) validateCareEnd(request.meetAt(), request.careEndAt());
        Dog careDog = careShare ? findOwnDog(userId, request.careDogId()) : null;
        if (request.category() == PostCategory.CARE_SHARE && !Boolean.TRUE.equals(request.liabilityAgreed())) {
            throw new BusinessException(ErrorCode.LIABILITY_AGREEMENT_REQUIRED);
        }
        Post post = postRepository.save(Post.builder()
                .author(author)
                .region(region)
                .category(request.category())
                .topic(request.topic())
                .title(request.title().strip())
                .content(request.content())
                .imageKeys(imageKeys)
                .meetAt(request.meetAt())
                .placeName(request.placeName())
                .latitude(request.latitude())
                .longitude(request.longitude())
                .maxParticipants(request.maxParticipants())
                .careEndAt(careShare ? request.careEndAt() : null)
                .careDog(careDog)
                .build());
        postRepository.flush();
        return PostDetailResponse.of(post, false, true, false, accessPolicy.nearby(userId).test(post), true, this::imageUrl);
    }

    /**
     * 목록 조회: 로그인한 회원이 설정한 동네 기준 반경(scope 생략 시 NEARBY), 시(CITY), 행정동(DONG)의 글만.
     * 비로그인이거나 동네가 없으면 REGION_REQUIRED (동네 설정 화면이 없는 예전 앱은 업데이트 안내를 보게 된다).
     * COUNTRY 는 지역 조건 없이 전체 글 (로그인 필요). ALL 은 같은 목록이지만 관리자만 쓸 수 있다 (아니면 FORBIDDEN).
     */
    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> search(Long viewerId, PostRegionScope scope, PostCategory category,
                                                    PostTopic topic, RecruitStatus recruitStatus, String keyword, Pageable pageable) {
        String regionCode = null;
        String cityCode = null;
        List<String> regionCodes = null;
        if (scope == PostRegionScope.ALL) {
            if (!accessPolicy.isAdmin(viewerId)) throw new BusinessException(ErrorCode.FORBIDDEN);
        } else if (scope == PostRegionScope.COUNTRY) {
            if (viewerId == null) throw new BusinessException(ErrorCode.REGION_REQUIRED);
        } else {
            Region region = userRegionService.findRegion(viewerId)
                    .orElseThrow(() -> new BusinessException(ErrorCode.REGION_REQUIRED));
            if (scope == PostRegionScope.DONG) regionCode = region.getCode();
            else if (scope == PostRegionScope.CITY) cityCode = region.getCityCode();
            else regionCodes = regionDirectory.nearbyCodes(region.getCode(), userRegionService.findRadiusKm(viewerId));
        }
        String kw = keyword == null || keyword.isBlank() ? null : keyword.strip();
        Page<Post> page = postRepository.search(viewerId, regionCode, cityCode, regionCodes, category, topic, recruitStatus, kw, pageable);
        return toSummaryPage(viewerId, page);
    }

    /** 관리자 전체 게시글: 지역 상관없이, 숨긴 글까지. 권한은 /admin/** 에서 확인한다 */
    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> searchForAdmin(Long adminId, String keyword, Pageable pageable) {
        String kw = keyword == null || keyword.isBlank() ? null : keyword.strip();
        return toSummaryPage(adminId, postRepository.searchForAdmin(kw, pageable));
    }

    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> getMyPosts(Long userId, Pageable pageable) {
        return toSummaryPage(userId, postRepository.findByAuthorId(userId, pageable));
    }

    @Transactional(readOnly = true)
    public PostDetailResponse get(Long viewerId, Long postId) {
        Post post = postRepository.findWithAuthorById(postId)
                // 관리자가 숨긴 글은 작성자 본인만 볼 수 있다
                .filter(p -> !p.isHidden() || p.isWrittenBy(viewerId))
                .orElseThrow(() -> new BusinessException(ErrorCode.POST_NOT_FOUND));
        accessPolicy.check(viewerId, post);
        boolean mine = post.isWrittenBy(viewerId);
        boolean participating = post.isRecruit() && participantRepository.existsByPostIdAndUserId(postId, viewerId);
        boolean nearby = accessPolicy.nearby(viewerId).test(post);
        return PostDetailResponse.of(post,
                postLikeRepository.existsByPostIdAndUserId(postId, viewerId),
                mine, participating, nearby,
                nearby || mine || participating || accessPolicy.isAdmin(viewerId),
                this::imageUrl);
    }

    @Transactional
    public PostDetailResponse update(Long userId, Long postId, PostUpdateRequest request) {
        Post post = getOwnPost(userId, postId);
        contentFilter.check(request.title(), request.content(), request.placeName());
        post.changeTopic(request.topic());
        if (request.title() != null) post.changeTitle(request.title().strip());
        if (request.content() != null) post.changeContent(request.content());
        if (request.imageKeys() != null) {
            Set<String> current = Set.copyOf(post.getImageKeys());
            validateNewImageKeys(request.imageKeys(), postId, current);
            List<String> removed = current.stream().filter(key -> !request.imageKeys().contains(key)).toList();
            post.replaceImages(request.imageKeys());
            afterCommit(() -> deleteImageFiles(removed));
        }

        if (post.isRecruit()) {
            if (request.meetAt() != null) {
                validateRecruitFields(request.meetAt(), 1);
                post.changeMeetAt(request.meetAt());
            }
            if (post.getCategory() == PostCategory.CARE_SHARE) {
                if (request.careEndAt() != null) post.changeCareEndAt(request.careEndAt());
                // 시작 시간만 바꿔도 끝나는 시간보다 늦어질 수 있어 바뀐 값끼리 비교한다
                validateCareEnd(post.getMeetAt(), post.getCareEndAt());
                if (request.careDogId() != null) post.changeCareDog(findOwnDog(userId, request.careDogId()));
            }
            post.changePlace(request.placeName(), request.latitude(), request.longitude());
            if (request.maxParticipants() != null) {
                if (request.maxParticipants() < post.getParticipantCount()) {
                    throw new BusinessException(ErrorCode.MAX_PARTICIPANTS_TOO_SMALL);
                }
                post.changeMaxParticipants(request.maxParticipants());
            }
        }
        postRepository.flush();
        return PostDetailResponse.of(post, postLikeRepository.existsByPostIdAndUserId(postId, userId), true, false,
                accessPolicy.nearby(userId).test(post), true, this::imageUrl);
    }

    @Transactional
    public void delete(Long userId, Long postId) {
        delete(getOwnPost(userId, postId));
    }

    /** 관리자 삭제: 작성자가 아니어도, 숨긴 글이어도 지운다. 권한은 /admin/** 에서 확인한다 */
    @Transactional
    public void deleteByAdmin(Long postId) {
        delete(postRepository.findWithAuthorById(postId)
                .orElseThrow(() -> new BusinessException(ErrorCode.POST_NOT_FOUND)));
    }

    // 댓글/좋아요/참여 내역/사진 목록은 DB FK(ON DELETE CASCADE)로 함께 삭제된다. 사진 파일은 커밋 뒤에 지운다
    private void delete(Post post) {
        List<String> imageKeys = List.copyOf(post.getImageKeys());
        postRepository.delete(post);
        afterCommit(() -> deleteImageFiles(imageKeys));
    }

    Post getOwnPost(Long userId, Long postId) {
        Post post = postRepository.findWithAuthorById(postId)
                .orElseThrow(() -> new BusinessException(ErrorCode.POST_NOT_FOUND));
        if (!post.isWrittenBy(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return post;
    }

    private PageResponse<PostSummaryResponse> toSummaryPage(Long viewerId, Page<Post> page) {
        // 목록은 로그인한 회원만 볼 수 있다 (비로그인은 위에서 REGION_REQUIRED)
        List<Long> ids = page.getContent().stream().map(Post::getId).toList();
        Set<Long> likedIds = ids.isEmpty() ? Set.of() : postLikeRepository.findLikedPostIds(viewerId, ids);
        Set<Long> joinedIds = ids.isEmpty() ? Set.of() : participantRepository.findJoinedPostIds(viewerId, ids);
        Predicate<Post> isNearby = accessPolicy.nearby(viewerId);
        boolean admin = accessPolicy.isAdmin(viewerId);
        return PageResponse.of(page, post -> {
            boolean nearby = isNearby.test(post);
            boolean placeVisible = nearby || admin || post.isWrittenBy(viewerId) || joinedIds.contains(post.getId());
            return PostSummaryResponse.of(post, likedIds.contains(post.getId()), nearby, placeVisible, this::imageUrl);
        });
    }

    /** 저장소 key 는 서명 URL 로, 예전에 URL 로 저장된 값은 그대로 */
    private String imageUrl(String stored) {
        return IMAGE_KEY.matcher(stored).matches() ? fileStorage.signedUrl(stored) : stored;
    }

    /**
     * 새로 붙이는 사진은 이 서버에 올린 게시글 사진 key 여야 하고, 다른 글에 이미 붙은 사진이면 안 된다.
     * (서명 URL 에 key 가 보이므로, 막지 않으면 남의 사진을 붙였다가 글을 지워 사진 파일까지 지울 수 있다)
     */
    private void validateNewImageKeys(List<String> keys, Long postId, Set<String> current) {
        Set<String> added = new HashSet<>();
        for (String key : keys) {
            if (current.contains(key)) continue;
            if (!IMAGE_KEY.matcher(key).matches() || !added.add(key)) {
                throw new BusinessException(ErrorCode.INVALID_POST_IMAGE);
            }
        }
        if (keys.size() != Set.copyOf(keys).size()) throw new BusinessException(ErrorCode.INVALID_POST_IMAGE);
        if (!added.isEmpty() && postRepository.existsImageKeyInOtherPost(added, postId)) {
            throw new BusinessException(ErrorCode.INVALID_POST_IMAGE);
        }
    }

    private void deleteImageFiles(List<String> keys) {
        keys.stream().filter(key -> IMAGE_KEY.matcher(key).matches()).forEach(fileStorage::delete);
    }

    // 파일 삭제는 되돌릴 수 없으므로 DB 트랜잭션 결과가 확정된 뒤에 실행한다
    private static void afterCommit(Runnable action) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    /** 끝나는 시간과 반려견은 이 항목이 없던 예전 앱도 글을 쓸 수 있게 선택으로 받는다 */
    private static void validateCareEnd(LocalDateTime startAt, LocalDateTime endAt) {
        if (endAt != null && (startAt == null || !endAt.isAfter(startAt))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "돌봄이 끝나는 시간은 시작 시간보다 늦어야 합니다.");
        }
    }

    private Dog findOwnDog(Long userId, Long dogId) {
        if (dogId == null) return null;
        return dogRepository.findById(dogId).filter(dog -> dog.isOwnedBy(userId))
                .orElseThrow(() -> new BusinessException(ErrorCode.DOG_NOT_FOUND));
    }

    private static void validateRecruitFields(LocalDateTime meetAt, Integer maxParticipants) {
        if (meetAt == null || maxParticipants == null || meetAt.isBefore(LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.RECRUIT_FIELDS_REQUIRED);
        }
    }
}
