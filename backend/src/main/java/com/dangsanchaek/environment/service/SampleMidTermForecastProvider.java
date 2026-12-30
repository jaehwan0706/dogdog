package com.dangsanchaek.environment.service;

import com.dangsanchaek.environment.domain.DailyWeather;
import com.dangsanchaek.environment.domain.SkyCondition;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * 공공데이터 인증키가 없을 때 쓰는 예시 중기예보 (로컬 개발·테스트용).
 * SampleWeatherProvider 와 같은 월별 평년 기온 곡선에서 최저·최고만 뽑아 쓴다.
 */
public class SampleMidTermForecastProvider implements MidTermForecastProvider {

    private static final double[] MONTHLY_MEAN = {-2, 1, 6, 13, 18, 23, 25, 26, 22, 15, 7, 0};
    private static final double DAILY_AMPLITUDE = 5;

    private final Clock clock;

    public SampleMidTermForecastProvider(Clock clock) {
        this.clock = clock;
    }

    @Override
    public boolean isSample() {
        return true;
    }

    @Override
    public List<DailyWeather> forecast(double latitude, double longitude) {
        LocalDate today = LocalDate.now(clock);
        List<DailyWeather> daily = new ArrayList<>();
        for (int i = 3; i <= 9; i++) {
            LocalDate date = today.plusDays(i);
            double mean = MONTHLY_MEAN[date.getMonthValue() - 1];
            SkyCondition sky = i % 3 == 0 ? SkyCondition.CLOUDY : SkyCondition.CLEAR;
            daily.add(new DailyWeather(date, round(mean - DAILY_AMPLITUDE), round(mean + DAILY_AMPLITUDE), sky, 10, true));
        }
        return daily;
    }

    private static double round(double value) {
        return Math.round(value * 10) / 10.0;
    }
}
