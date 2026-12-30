package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;

/**
 * PostGIS 가 없는 DB(테스트용 H2)에서 쓰는 예시 동네. 좌표는 가장 가까운 예시 동네로 정한다.
 * 코드는 실제 행정동 코드와 겹치지 않도록 99 로 시작한다.
 */
public class SampleRegionDirectory implements RegionDirectory {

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

    @Override
    public Optional<Region> findByCode(String code) {
        return SAMPLES.stream().map(Sample::region).filter(r -> r.getCode().equals(code)).findFirst().map(Region::copy);
    }

    @Override
    public List<String> nearbyCodes(String code, double radiusKm) {
        Optional<Sample> origin = SAMPLES.stream().filter(s -> s.region().getCode().equals(code)).findFirst();
        if (origin.isEmpty()) return List.of(code);
        Sample from = origin.get();
        List<String> codes = SAMPLES.stream()
                .filter(s -> distanceKm(from, s) <= radiusKm)
                .map(s -> s.region().getCode())
                .toList();
        return codes.isEmpty() ? List.of(code) : codes;
    }

    // 작은 범위라 정밀한 haversine 대신 위경도를 km 로 환산한 평면 근사로 충분하다
    private static double distanceKm(Sample a, Sample b) {
        double kmPerDegLat = 111.0;
        double dLat = (a.latitude() - b.latitude()) * kmPerDegLat;
        double dLng = (a.longitude() - b.longitude()) * kmPerDegLat * Math.cos(Math.toRadians(a.latitude()));
        return Math.sqrt(dLat * dLat + dLng * dLng);
    }

    @Override
    public List<RegionOption> sidos() {
        var options = new LinkedHashMap<String, RegionOption>();
        SAMPLES.forEach(s -> options.putIfAbsent(s.region().getSido(),
                new RegionOption(s.region().getCode().substring(0, 2), s.region().getSido())));
        return List.copyOf(options.values());
    }

    @Override
    public List<RegionOption> sigungus(String sido) {
        var options = new LinkedHashMap<String, RegionOption>();
        SAMPLES.stream().map(Sample::region).filter(r -> r.getSido().equals(sido))
                .forEach(r -> options.putIfAbsent(r.getSigungu(), new RegionOption(r.getSigunguCode(), r.getSigungu())));
        return List.copyOf(options.values());
    }

    @Override
    public List<RegionOption> dongs(String sido, String sigungu) {
        return SAMPLES.stream().map(Sample::region)
                .filter(r -> r.getSido().equals(sido) && r.getSigungu().equals(sigungu))
                .map(r -> new RegionOption(r.getCode(), r.getDong()))
                .toList();
    }

    private static double squaredDistance(Sample s, double latitude, double longitude) {
        double dLat = s.latitude() - latitude;
        double dLng = (s.longitude() - longitude) * Math.cos(Math.toRadians(latitude));
        return dLat * dLat + dLng * dLng;
    }
}
