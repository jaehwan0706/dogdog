package com.dangsanchaek.config;

import com.dangsanchaek.config.properties.RegionProperties;
import com.dangsanchaek.region.service.KakaoRegionResolver;
import com.dangsanchaek.region.service.RegionResolver;
import com.dangsanchaek.region.service.SampleRegionResolver;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** 동네(행정동) 조회: 카카오 REST API 키가 있으면 카카오 로컬 API, 없으면 예시 동네 */
@Slf4j
@Configuration
public class RegionConfig {

    @Bean
    public RegionResolver regionResolver(RegionProperties properties) {
        if (properties.hasKakaoKey()) return new KakaoRegionResolver(properties.kakaoRestApiKey().trim());
        log.warn("app.region.kakao-rest-api-key 가 없어 예시 동네(성수동·신안동 등)로 동네를 설정합니다.");
        return new SampleRegionResolver();
    }
}
