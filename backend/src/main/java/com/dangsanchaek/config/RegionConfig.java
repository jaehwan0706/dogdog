package com.dangsanchaek.config;

import com.dangsanchaek.region.service.PostgisRegionDirectory;
import com.dangsanchaek.region.service.RegionDirectory;
import com.dangsanchaek.region.service.SampleRegionDirectory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

/**
 * 동네(행정동) 목록·판별. PostgreSQL 이면 PostGIS 경계 테이블(admin_dong), 아니면(테스트용 H2) 예시 동네.
 * PostGIS 확장은 Flyway V22 가 설치한다.
 */
@Slf4j
@Configuration
public class RegionConfig {

    @Bean
    public RegionDirectory regionDirectory(JdbcTemplate jdbc) {
        String product = jdbc.execute((java.sql.Connection c) -> c.getMetaData().getDatabaseProductName());
        if ("PostgreSQL".equals(product)) {
            List<String> schema = jdbc.queryForList("""
                    SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
                    WHERE e.extname = 'postgis'""", String.class);
            if (schema.isEmpty()) throw new IllegalStateException("PostGIS 확장이 없습니다. Flyway V22 가 적용됐는지 확인하세요.");
            return new PostgisRegionDirectory(jdbc, schema.getFirst());
        }
        log.warn("{} 에는 PostGIS 가 없어 예시 동네(성수동·신안동 등)를 씁니다.", product);
        return new SampleRegionDirectory();
    }
}
