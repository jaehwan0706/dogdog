package com.dangsanchaek.community.service;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.service.RegionDirectory;
import com.dangsanchaek.region.service.UserRegionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.function.Predicate;

/**
 * 커뮤니티 접근 규칙: 로그인한 회원은 모든 지역의 글(상세·댓글·좋아요·모집 참여)을 볼 수 있다. 비로그인은 POST_NOT_FOUND.
 * 모집 글의 약속 장소는 가까운 회원(같은 시 또는 내 동네 범위 안)·참여한 회원·작성자·관리자에게만 보인다.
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
        return viewerId != null;
    }

    /** 글이 이 회원의 동네와 가까운지(같은 시 또는 동네 범위 안). 목록에서 글마다 다시 조회하지 않도록 조건을 만들어 돌려준다 */
    public Predicate<Post> nearby(Long viewerId) {
        Region mine = viewerId == null ? null : userRegionService.findRegion(viewerId).orElse(null);
        if (mine == null) return post -> false;
        Set<String> codes = Set.copyOf(regionDirectory.nearbyCodes(mine.getCode(), userRegionService.findRadiusKm(viewerId)));
        return post -> {
            Region region = post.getRegion();
            if (region == null) return false;
            return (region.getCityCode() != null && region.getCityCode().equals(mine.getCityCode())) || codes.contains(region.getCode());
        };
    }

    /** 활성 관리자 */
    public boolean isAdmin(Long viewerId) {
        if (viewerId == null) return false;
        return userRepository.findById(viewerId).filter(User::isActive).map(User::isAdmin).orElse(false);
    }
}
