package com.dangsanchaek.region.dto;

import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.domain.UserRegion;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public final class RegionDtos {

    private RegionDtos() {
    }

    /** 앱의 현재 위치. 행정동을 찾는 데만 쓰고 저장하지 않는다. */
    public record RegionSetRequest(
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude
    ) {
    }

    /** 게시글 목록·상세에 붙는 동네 */
    /** 내 동네 (본인에게만). city: 커뮤니티 목록 단위 (천안시 / 아산시 / 성동구) */
    public record RegionResponse(String code, String sido, String sigungu, String city, String dong) {
        public static RegionResponse from(Region region) {
            if (region == null || region.getCode() == null) return null;
            return new RegionResponse(region.getCode(), region.getSido(), region.getSigungu(), region.getCity(),
                    region.getDong());
        }
    }

    /**
     * 게시글에 붙는 동네. 사용자가 적을 때 동 이름으로 작성자가 특정되지 않도록 시 단위만 내려준다
     * (DB 에는 행정동까지 저장돼 있어 나중에 동 표시를 다시 켤 수 있다).
     */
    public record PostRegionResponse(String city) {
        public static PostRegionResponse from(Region region) {
            if (region == null || region.getCode() == null) return null;
            return new PostRegionResponse(region.getCity());
        }
    }

    /** 내 동네. 설정하지 않았으면 region 이 null */
    public record MyRegionResponse(RegionResponse region, LocalDateTime updatedAt) {
        public static MyRegionResponse from(UserRegion userRegion) {
            if (userRegion == null) return new MyRegionResponse(null, null);
            return new MyRegionResponse(RegionResponse.from(userRegion.getRegion()), userRegion.getUpdatedAt());
        }
    }
}
