package com.dangsanchaek.course.dto;

import com.dangsanchaek.course.domain.Park;

import java.time.LocalDate;
import java.util.List;

public final class ParkDtos {

    private ParkDtos() {
    }

    public record ParkSummaryResponse(Long id, String name, String parkType, double latitude, double longitude, String address) {
        public static ParkSummaryResponse from(Park p) {
            return new ParkSummaryResponse(p.getId(), p.getName(), p.getParkType(), p.getLatitude(), p.getLongitude(), p.getAddress());
        }
    }

    /** truncated: 범위 안에 공원이 더 있어 가까운 것만 담았음 */
    public record ParkMapResponse(List<ParkSummaryResponse> parks, boolean truncated) {
    }

    public record ParkDetailResponse(Long id, String name, String parkType, double latitude, double longitude,
                                     String roadAddress, String lotAddress, String convenience, LocalDate sourceUpdatedAt) {
        public static ParkDetailResponse from(Park p) {
            return new ParkDetailResponse(p.getId(), p.getName(), p.getParkType(), p.getLatitude(), p.getLongitude(),
                    p.getRoadAddress(), p.getLotAddress(), p.getConvenience(), p.getSourceUpdatedAt());
        }
    }
}
