package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.Optional;

/**
 * 카카오 로컬 API "좌표로 행정구역정보 받기" (coord2regioncode). region_type 이 H 인 문서가 행정동이다.
 * 카카오 로그인과 같은 REST API 키를 쓰며, 카카오 개발자 콘솔에서 "카카오맵" 사용 설정을 켜야 한다.
 */
public class KakaoRegionResolver implements RegionResolver {

    private static final String BASE_URL = "https://dapi.kakao.com";

    private final RestClient client;
    private final String restApiKey;

    public KakaoRegionResolver(String restApiKey) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.client = RestClient.builder().baseUrl(BASE_URL).requestFactory(factory).build();
        this.restApiKey = restApiKey;
    }

    @Override
    public Optional<Region> resolve(double latitude, double longitude) {
        JsonNode root;
        try {
            root = client.get()
                    .uri(uri -> uri.path("/v2/local/geo/coord2regioncode.json")
                            .queryParam("x", longitude)
                            .queryParam("y", latitude)
                            .build())
                    .header("Authorization", "KakaoAK " + restApiKey)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException e) {
            throw new RegionLookupException("카카오 행정구역 조회 실패: " + e.getMessage(), e);
        }
        if (root == null) return Optional.empty();
        for (JsonNode doc : root.path("documents")) {
            if (!"H".equals(doc.path("region_type").asString(""))) continue;
            String code = doc.path("code").asString("");
            String dong = doc.path("region_3depth_name").asString("");
            // 바다 위 등은 코드나 동 이름이 비어 있다
            if (code.length() != 10 || dong.isBlank()) return Optional.empty();
            return Optional.of(new Region(code,
                    doc.path("region_1depth_name").asString(""),
                    doc.path("region_2depth_name").asString(""),
                    dong));
        }
        return Optional.empty();
    }
}
