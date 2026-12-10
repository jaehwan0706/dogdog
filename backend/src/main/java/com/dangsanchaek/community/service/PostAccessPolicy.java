package com.dangsanchaek.community.service;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.service.UserRegionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 동네 커뮤니티 접근 규칙: 게시글(상세·댓글·좋아요·모집 참여)은 내 동네와 같은 시의 글만 볼 수 있다.
 * 예외: 작성자 본인(동네를 옮겨도 "내가 쓴 글"에서 자기 글을 관리), 관리자.
 * 다른 시의 글은 존재 여부도 드러내지 않도록 POST_NOT_FOUND 로 응답한다.
 */
@Component
@RequiredArgsConstructor
public class PostAccessPolicy {

    private final UserRegionService userRegionService;
    private final UserRepository userRepository;

    public void check(Long viewerId, Post post) {
        if (!canAccess(viewerId, post)) {
            throw new BusinessException(ErrorCode.POST_NOT_FOUND);
        }
    }

    public boolean canAccess(Long viewerId, Post post) {
        if (viewerId == null) return false;
        if (post.isWrittenBy(viewerId)) return true;
        Region postRegion = post.getRegion();
        if (postRegion != null && postRegion.getCityCode() != null) {
            boolean sameCity = userRegionService.findRegion(viewerId)
                    .map(region -> postRegion.getCityCode().equals(region.getCityCode()))
                    .orElse(false);
            if (sameCity) return true;
        }
        return isAdmin(viewerId);
    }

    /** 활성 관리자. 다른 지역 글 상세·전체 지역 목록을 볼 수 있다 */
    public boolean isAdmin(Long viewerId) {
        if (viewerId == null) return false;
        return userRepository.findById(viewerId).filter(User::isActive).map(User::isAdmin).orElse(false);
    }
}
