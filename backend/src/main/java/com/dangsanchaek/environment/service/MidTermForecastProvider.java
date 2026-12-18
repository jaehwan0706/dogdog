package com.dangsanchaek.environment.service;

import com.dangsanchaek.environment.domain.DailyWeather;

import java.util.List;

/**
 * 기상청 중기예보(발표일 기준 +3일 ~ +10일, 시/도 단위). 지원 밖 위치는 빈 목록, 실패하면 RuntimeException.
 */
public interface MidTermForecastProvider {

    List<DailyWeather> forecast(double latitude, double longitude);

    /** 실제 API 가 아닌 예시 데이터인지 (공공데이터 인증키가 없을 때) */
    boolean isSample();
}
