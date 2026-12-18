package com.dangsanchaek.environment.domain;

import java.time.LocalDate;

/**
 * 하루 단위 예보 (오늘 포함 최대 10일).
 * 오늘부터 2~3일은 단기예보 시간별 값을 모아 계산하고, 그 뒤로는 기상청 중기예보(시/도 단위)로 받는다.
 *
 * @param midTerm 중기예보로 받은 날인지 (시/도 단위라 단기예보보다 거칠고, 오전·오후 대표값 하나뿐)
 */
public record DailyWeather(
        LocalDate date,
        Double tempMin,
        Double tempMax,
        SkyCondition sky,
        Integer precipitationProbability,
        boolean midTerm
) {
}
