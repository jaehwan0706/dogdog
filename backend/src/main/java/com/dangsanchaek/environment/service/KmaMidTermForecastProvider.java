package com.dangsanchaek.environment.service;

import com.dangsanchaek.environment.domain.DailyWeather;
import com.dangsanchaek.environment.domain.SkyCondition;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.JsonNode;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 기상청 중기예보 조회서비스(공공데이터포털, MidFcstInfoService) — 발표일 기준 +3일 ~ +10일.
 * 육상예보(getMidLandFcst: 하늘상태·강수확률)와 기온예보(getMidTa: 최저·최고기온)를 따로 불러 합친다.
 * <p>
 * 중기예보 regId 는 시/도(육상) · 대표 관측지점(기온) 단위라 단기예보보다 거칠다. 이 서비스는 전국을
 * 모두 다루는 공식 지역코드표 대신, 주요 도시 좌표에서 가장 가까운 지점을 찾아 근사한다 — 그 도시에서
 * 멀리 떨어진 곳은 실제보다 부정확할 수 있다. 기온 조회가 실패해도(코드가 틀렸거나 지점이 없으면)
 * 하늘상태·강수확률은 그대로 쓰고 기온만 비워 둔다.
 */
@Slf4j
public class KmaMidTermForecastProvider implements MidTermForecastProvider {

    private static final String BASE_URL = "https://apis.data.go.kr/1360000/MidFcstInfoService";
    private static final int FIRST_DAY = 3;
    private static final int LAST_DAY = 10;
    private static final int SPLIT_LAST_DAY = 7; // 7일 뒤까지는 오전·오후 구분, 8~10일은 하루 한 값
    private static final DateTimeFormatter TM_FC = DateTimeFormatter.ofPattern("yyyyMMddHHmm");

    private record Station(String name, double lat, double lon, String landRegId, String taRegId) {
    }

    // 주요 도시의 대표 좌표·중기예보 지역코드. 정부가 배포하는 전체 지역코드표의 일부만 담았다(위 설명 참고).
    private static final List<Station> STATIONS = List.of(
            new Station("서울", 37.5665, 126.9780, "11B00000", "11B10101"),
            new Station("인천", 37.4563, 126.7052, "11B00000", "11B20201"),
            new Station("수원", 37.2636, 127.0286, "11B00000", "11B20601"),
            new Station("춘천", 37.8813, 127.7298, "11D10000", "11D10301"),
            new Station("강릉", 37.7519, 128.8761, "11D20000", "11D20401"),
            new Station("청주", 36.6424, 127.4890, "11C20000", "11C20101"),
            new Station("대전", 36.3504, 127.3845, "11C10000", "11C10301"),
            new Station("전주", 35.8242, 127.1480, "11F20000", "11F10201"),
            new Station("광주", 35.1595, 126.8526, "11F10000", "11F20501"),
            new Station("대구", 35.8714, 128.6014, "11H10000", "11H10701"),
            new Station("부산", 35.1796, 129.0756, "11H20000", "11H20201"),
            new Station("울산", 35.5384, 129.3114, "11H20000", "11H20101"),
            new Station("창원", 35.2279, 128.6811, "11H20000", "11H20301"),
            new Station("제주", 33.4996, 126.5312, "11G00000", "11G00201"));

    private final PublicDataHttp http;
    private final Clock clock;
    private final TtlCache<String, JsonNode> landCache;
    private final TtlCache<String, JsonNode> taCache;

    public KmaMidTermForecastProvider(String serviceKey, Clock clock) {
        this.http = new PublicDataHttp(serviceKey);
        this.clock = clock;
        this.landCache = new TtlCache<>(java.time.Duration.ofHours(3), clock);
        this.taCache = new TtlCache<>(java.time.Duration.ofHours(3), clock);
    }

    @Override
    public boolean isSample() {
        return false;
    }

    @Override
    public List<DailyWeather> forecast(double latitude, double longitude) {
        Station station = nearest(latitude, longitude);
        LocalDateTime tmFc = tmFcBase(LocalDateTime.now(clock));
        String tmFcParam = tmFc.format(TM_FC);
        LocalDate baseDate = tmFc.toLocalDate();

        JsonNode land = landCache.get(station.landRegId() + "@" + tmFcParam,
                () -> http.get(BASE_URL + "/getMidLandFcst", params(station.landRegId(), tmFcParam)));

        Map<Integer, Double> tempMin = new LinkedHashMap<>();
        Map<Integer, Double> tempMax = new LinkedHashMap<>();
        try {
            JsonNode ta = taCache.get(station.taRegId() + "@" + tmFcParam,
                    () -> http.get(BASE_URL + "/getMidTa", params(station.taRegId(), tmFcParam)));
            JsonNode item = firstItem(ta);
            for (int day = FIRST_DAY; day <= LAST_DAY; day++) {
                tempMin.put(day, asDouble(item.path("taMin" + day)));
                tempMax.put(day, asDouble(item.path("taMax" + day)));
            }
        } catch (RuntimeException e) {
            log.warn("기상청 중기 기온예보 조회 실패 ({}): {}", station.name(), e.getMessage());
        }

        JsonNode landItem = firstItem(land);
        List<DailyWeather> daily = new ArrayList<>();
        for (int day = FIRST_DAY; day <= LAST_DAY; day++) {
            SkyCondition sky;
            Integer pop;
            if (day <= SPLIT_LAST_DAY) {
                String skyText = orElse(landItem.path("wf" + day + "Pm").asString(""), landItem.path("wf" + day + "Am").asString(""));
                Integer am = asInt(landItem.path("rnSt" + day + "Am"));
                Integer pm = asInt(landItem.path("rnSt" + day + "Pm"));
                sky = parseSky(skyText);
                pop = max(am, pm);
            } else {
                sky = parseSky(landItem.path("wf" + day).asString(""));
                pop = asInt(landItem.path("rnSt" + day));
            }
            daily.add(new DailyWeather(baseDate.plusDays(day), tempMin.get(day), tempMax.get(day), sky, pop, true));
        }
        return daily;
    }

    /** 지금 기준으로 받을 수 있는 가장 최근 발표(06:00/18:00). 발표 직후엔 자료가 없을 수 있어 20분 여유를 둔다 */
    static LocalDateTime tmFcBase(LocalDateTime now) {
        LocalDateTime available = now.minusMinutes(20);
        LocalDate date = available.toLocalDate();
        int hour = available.getHour();
        if (hour >= 18) return date.atTime(18, 0);
        if (hour >= 6) return date.atTime(6, 0);
        return date.minusDays(1).atTime(18, 0);
    }

    private static Station nearest(double latitude, double longitude) {
        return STATIONS.stream()
                .min((a, b) -> Double.compare(distance(a, latitude, longitude), distance(b, latitude, longitude)))
                .orElseThrow();
    }

    private static double distance(Station s, double lat, double lon) {
        double dLat = s.lat() - lat;
        double dLon = s.lon() - lon;
        return dLat * dLat + dLon * dLon;
    }

    private static Map<String, String> params(String regId, String tmFc) {
        Map<String, String> params = new LinkedHashMap<>();
        params.put("pageNo", "1");
        params.put("numOfRows", "10");
        params.put("dataType", "JSON");
        params.put("regId", regId);
        params.put("tmFc", tmFc);
        return params;
    }

    private static JsonNode firstItem(JsonNode body) {
        return body.path("items").path("item").get(0);
    }

    private static SkyCondition parseSky(String text) {
        if (text == null || text.isBlank()) return null;
        if (text.contains("흐") ) return SkyCondition.OVERCAST;
        if (text.contains("구름많")) return SkyCondition.CLOUDY;
        if (text.contains("맑")) return SkyCondition.CLEAR;
        return null;
    }

    private static String orElse(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static Integer max(Integer a, Integer b) {
        if (a == null) return b;
        if (b == null) return a;
        return Math.max(a, b);
    }

    private static Double asDouble(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) return null;
        try {
            return Double.parseDouble(node.asString(""));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Integer asInt(JsonNode node) {
        Double value = asDouble(node);
        return value == null ? null : (int) Math.round(value);
    }
}
