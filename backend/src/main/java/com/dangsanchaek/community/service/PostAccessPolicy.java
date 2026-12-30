package com.dangsanchaek.community.service;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostCategory;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.service.RegionDirectory;
import com.dangsanchaek.region.service.UserRegionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 동네 커뮤니티 접근 규칙: 게시글(상세·댓글·좋아요·모집 참여)은 같은 시의 글이거나, 내 동네 범위(반경) 안의 글만 볼 수 있다.
 * 자유게시판 글은 가까운 글이 없을 때 전국 목록에도 나오므로 로그인한 회원이면 볼 수 있다. 모집 글은 만날 시간·장소가 있어 동네 안에만 보인다.
 * 예외: 작성자 본인(동네를 옮겨도 "내가 쓴 글"에서 자기 글을 관리), 관리자.
 * 범위 밖 글은 존재 여부도 드러내지 않도록 POST_NOT_FOUND 로 응답한다.
 */
@Component
@RequiredArgsConstructor
public class PostAccessPolicy {

    private final UserRegionService userRegionService;
    private final RegionDirectory regionDirectory;
    private final UserRepository userRepository;

    public void check(Long viewerId, Post post) {
        if (!canAccess(viewerId, post)) {
            throw new BusinessException(ErrorCode.POST_NOT_FOUND);
        }
    }

    public boolean canAccess(Long viewerId, Post post) {
        if (viewerId == null) return false;
        if (post.isWrittenBy(viewerId)) return true;
        if (post.getCategory() == PostCategory.FREE) return true;
        Region postRegion = post.getRegion();
        if (postRegion != null) {
            Region viewerRegion = userRegionService.findRegion(viewerId).orElse(null);
            if (viewerRegion != null) {
                boolean sameCity = postRegion.getCityCode() != null && postRegion.getCityCode().equals(viewerRegion.getCityCode());
                if (sameCity) return true;
                double radiusKm = userRegionService.findRadiusKm(viewerId);
                if (regionDirectory.nearbyCodes(viewerRegion.getCode(), radiusKm).contains(postRegion.getCode())) return true;
            }
        }
        return isAdmin(viewerId);
    }

    /** 활성 관리자. 다른 지역 글 상세·전체 지역 목록을 볼 수 있다 */
    public boolean isAdmin(Long viewerId) {
        if (viewerId == null) return false;
        return userRepository.findById(viewerId).filter(User::isActive).map(User::isAdmin).orElse(false);
    }
}
