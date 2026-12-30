package com.dangsanchaek.region.dto;

import com.dangsanchaek.region.domain.Region;
import com.dangsanchaek.region.domain.UserRegion;
import com.dangsanchaek.region.service.RegionDirectory.RegionOption;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDateTime;
import java.util.List;

public final class RegionDtos {

    private RegionDtos() {
    }

    /**
     * 동네 설정. 현재 위치(latitude·longitude, 위치 인증) 또는 목록에서 고른 행정동 code 중 하나.
     * 좌표는 행정동을 찾는 데만 쓰고 저장하지 않는다.
     */
    public record RegionSetRequest(
            @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            @Pattern(regexp = "\\d{10}") String code
    ) {
    }

    /** 좌표로 찾은 행정동 (GET /regions/resolve). fullName: "충청남도 천안시 서북구 성정1동" */
    public record ResolvedRegionResponse(String code, String sido, String sigungu, String dong, String fullName) {
        public static ResolvedRegionResponse from(Region region) {
            String fullName = region.getSido().equals(region.getSigungu())
                    ? region.getSido() + " " + region.getDong()
                    : region.getSido() + " " + region.getSigungu() + " " + region.getDong();
            return new ResolvedRegionResponse(region.getCode(), region.getSido(), region.getSigungu(), region.getDong(),
                    fullName);
        }
    }

    /** 동네 직접 선택 목록. level: SIDO / SIGUNGU / DONG */
    public record RegionOptionsResponse(String level, List<RegionOption> items) {
    }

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

    /**
     * 내 동네. 설정하지 않았으면 region 이 null. verified: 현재 위치로 인증했으면 true, 직접 골랐으면 false
     * radiusKm: 내 동네 글과 함께 볼 다른 동네까지의 반경(당근마켓의 동네 범위와 같은 개념, km 단위)
     */
    public record MyRegionResponse(RegionResponse region, Boolean verified, Double radiusKm, LocalDateTime updatedAt) {
        public static MyRegionResponse from(UserRegion userRegion) {
            if (userRegion == null) return new MyRegionResponse(null, null, null, null);
            return new MyRegionResponse(RegionResponse.from(userRegion.getRegion()), userRegion.isVerified(),
                    userRegion.getRadiusKm(), userRegion.getUpdatedAt());
        }
    }

    /** 동네 범위(반경) 설정. {@link UserRegion#MIN_RADIUS_KM} ~ {@link UserRegion#MAX_RADIUS_KM} */
    public record RegionRadiusRequest(
            @NotNull @DecimalMin("1.0") @DecimalMax("20.0") Double radiusKm
    ) {
    }
}
