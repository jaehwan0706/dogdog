package com.dangsanchaek.walk.service;

import com.dangsanchaek.walk.domain.WalkPoint;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/** 기록이 끊긴 구간 규칙. 앱(frontend/tests/geo.test.mjs)도 같은 값으로 확인한다. */
class DistanceTest {

    // 위도 0.001도 ≈ 111.2m
    @Test
    void 끊긴_구간은_거리에서_뺀다() {
        List<WalkPoint> route = List.of(point(0, 37.500, 0L), point(1, 37.501, 60_000L), point(2, 37.511, 360_000L), point(3, 37.512, 420_000L));
        assertThat(Distance.routeMeters(route)).isCloseTo(222.4, within(0.5));
    }

    @Test
    void 오래_쉬었어도_가까우면_이어_더한다() {
        assertThat(Distance.routeMeters(List.of(point(0, 37.5000, 0L), point(1, 37.5002, 600_000L)))).isCloseTo(22.2, within(0.1));
    }

    @Test
    void 시각이_없는_예전_앱_좌표는_그대로_더한다() {
        assertThat(Distance.routeMeters(List.of(point(0, 37.500, null), point(1, 37.510, null)))).isCloseTo(1112, within(1.0));
    }

    private static WalkPoint point(int seq, double latitude, Long recordedAtMs) {
        return new WalkPoint(1L, seq, latitude, 127.0, recordedAtMs);
    }
}
