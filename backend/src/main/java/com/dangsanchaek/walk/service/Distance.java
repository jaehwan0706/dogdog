package com.dangsanchaek.walk.service;

import com.dangsanchaek.walk.domain.WalkPoint;

import java.util.List;

/** 위경도 좌표 사이 거리 (하버사인 공식, 지구를 구로 근사). 산책 거리 정도에서는 오차가 무시할 만하다. */
public final class Distance {

    private static final double EARTH_RADIUS_METERS = 6_371_000;

    /**
     * 기록이 끊긴 구간: 직전 좌표에서 60초 넘게 지나고 50m 넘게 떨어져 있으면 그 사이 어디로 갔는지 알 수 없으므로
     * 직선거리를 더하지 않는다. 앱의 산책 중 거리(frontend/src/utils/geo.ts 의 isRouteGap)와 같은 기준이다.
     */
    static final long GAP_MILLIS = 60_000;
    static final double GAP_METERS = 50;

    private Distance() {
    }

    public static double meters(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    /** seq 순으로 정렬된 경로의 총 길이 */
    static double routeMeters(List<WalkPoint> route) {
        double total = 0;
        for (int i = 1; i < route.size(); i++) {
            WalkPoint a = route.get(i - 1);
            WalkPoint b = route.get(i);
            double step = meters(a.getLatitude(), a.getLongitude(), b.getLatitude(), b.getLongitude());
            if (!isGap(a, b, step)) total += step;
        }
        return total;
    }

    /** 측정 시각이 없는 좌표(예전 앱)는 끊겼는지 알 수 없어 그대로 더한다. */
    private static boolean isGap(WalkPoint a, WalkPoint b, double step) {
        return a.getRecordedAtMs() != null && b.getRecordedAtMs() != null
                && b.getRecordedAtMs() - a.getRecordedAtMs() > GAP_MILLIS && step > GAP_METERS;
    }
}
