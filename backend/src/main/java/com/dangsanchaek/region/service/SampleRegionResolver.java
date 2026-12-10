package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * 카카오 REST API 키가 없을 때(로컬 개발·테스트) 쓰는 예시 동네. 몇 개 동네 중 가장 가까운 곳을 돌려준다.
 * 코드는 실제 행정동 코드와 겹치지 않도록 99 로 시작한다.
 */
public class SampleRegionResolver implements RegionResolver {

    private record Sample(double latitude, double longitude, Region region) {
    }

    private static final List<Sample> SAMPLES = List.of(
            new Sample(37.5446, 127.0447, new Region("9900100001", "서울특별시", "성동구", "성수동")),
            new Sample(37.5612, 127.0371, new Region("9900100002", "서울특별시", "성동구", "왕십리동")),
            new Sample(37.5636, 126.9850, new Region("9900200001", "서울특별시", "중구", "명동")),
            new Sample(36.8410, 127.1800, new Region("9913100001", "충청남도", "천안시 동남구", "신안동")),
            new Sample(36.8190, 127.1560, new Region("9913100002", "충청남도", "천안시 동남구", "신부동")),
            new Sample(36.8200, 127.1380, new Region("9913300001", "충청남도", "천안시 서북구", "성정동")),
            new Sample(36.7898, 127.0018, new Region("9920000001", "충청남도", "아산시", "온양1동")));

    @Override
    public Optional<Region> resolve(double latitude, double longitude) {
        return SAMPLES.stream()
                .min(Comparator.comparingDouble(s -> squaredDistance(s, latitude, longitude)))
                .map(s -> s.region().copy());
    }

    private static double squaredDistance(Sample s, double latitude, double longitude) {
        double dLat = s.latitude() - latitude;
        double dLng = (s.longitude() - longitude) * Math.cos(Math.toRadians(latitude));
        return dLat * dLat + dLng * dLng;
    }
}
