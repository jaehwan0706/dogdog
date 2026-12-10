package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * PostgreSQL + PostGIS 에서 좌표 → 행정동 판별. Docker 가 없으면 건너뛴다 (CI 에서는 돈다).
 * <p>
 * 경계는 vuski/admdongkor ver20261001 에서 뽑은 3개 행정동(src/test/resources/region/admin-dong-fixture.geojsonl)이고,
 * 운영 적재 스크립트와 같은 scripts/sql/admin_dong_swap.sql 로 넣는다 (이름 맞추기까지 함께 검증).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class RegionPostgisTest {

    @Container
    static final PostgreSQLContainer POSTGIS = new PostgreSQLContainer(
            DockerImageName.parse("postgis/postgis:16-3.4").asCompatibleSubstituteFor("postgres"));

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGIS::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGIS::getUsername);
        registry.add("spring.datasource.password", POSTGIS::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void loadBoundaries() throws Exception {
        List<String> features = Files.readAllLines(Path.of("src/test/resources/region/admin-dong-fixture.geojsonl"),
                StandardCharsets.UTF_8);
        String swap = Files.readString(Path.of("../scripts/sql/admin_dong_swap.sql"), StandardCharsets.UTF_8);
        // 적재 스크립트처럼 한 연결에서 임시 테이블 → 교체
        jdbc.execute((java.sql.Connection c) -> {
            try (Statement s = c.createStatement()) {
                s.execute("CREATE TEMP TABLE IF NOT EXISTS admin_dong_import (feature jsonb NOT NULL)");
                s.execute("TRUNCATE admin_dong_import");
            }
            try (PreparedStatement ps = c.prepareStatement("INSERT INTO admin_dong_import VALUES (?::jsonb)")) {
                for (String f : features) {
                    ps.setString(1, f);
                    ps.addBatch();
                }
                ps.executeBatch();
            }
            try (Statement s = c.createStatement()) {
                s.execute(swap);
                s.execute("DROP TABLE admin_dong_import");
            }
            return null;
        });
    }

    @Test
    void 실제_좌표로_행정동을_찾는다() throws Exception {
        String user = signup();
        // 천안시청: 일반구는 띄어 쓴다 (카카오로 저장된 기존 동네와 같은 형식)
        call(get("/regions/resolve").param("lat", "36.8151").param("lng", "127.1139"), user, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("4413356600"))
                .andExpect(jsonPath("$.sido").value("충청남도"))
                .andExpect(jsonPath("$.sigungu").value("천안시 서북구"))
                .andExpect(jsonPath("$.dong").value("불당1동"))
                .andExpect(jsonPath("$.fullName").value("충청남도 천안시 서북구 불당1동"));
        // 강남구청
        call(get("/regions/resolve").param("lat", "37.5172").param("lng", "127.0473"), user, null)
                .andExpect(jsonPath("$.code").value("1168059000"))
                .andExpect(jsonPath("$.sigungu").value("강남구"))
                .andExpect(jsonPath("$.dong").value("삼성2동"));
        // 세종시청: 시군구가 없어 시도 이름
        call(get("/regions/resolve").param("lat", "36.48").param("lng", "127.289"), user, null)
                .andExpect(jsonPath("$.code").value("3611056000"))
                .andExpect(jsonPath("$.sigungu").value("세종특별자치시"))
                .andExpect(jsonPath("$.fullName").value("세종특별자치시 보람동"));
    }

    @Test
    void 경계_밖이면_404_한국_밖이면_400() throws Exception {
        String user = signup();
        // 서해 바다 (한국 범위 안이지만 어느 행정동에도 없다)
        call(get("/regions/resolve").param("lat", "36.0").param("lng", "125.5"), user, null)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("REGION_NOT_FOUND"));
        call(get("/regions/resolve").param("lat", "35.68").param("lng", "139.69"), user, null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REGION_OUT_OF_RANGE"));
        call(get("/regions/resolve").param("lat", "95").param("lng", "127"), user, null)
                .andExpect(status().isBadRequest());
    }

    @Test
    void 목록과_코드로_동네를_설정한다() throws Exception {
        String user = signup();
        call(get("/regions"), user, null).andExpect(jsonPath("$.items[*].name", hasItem("충청남도")));
        call(get("/regions").param("sido", "충청남도"), user, null)
                .andExpect(jsonPath("$.items[0].code").value("44133"))
                .andExpect(jsonPath("$.items[0].name").value("천안시 서북구"));
        call(get("/regions").param("sido", "충청남도").param("sigungu", "천안시 서북구"), user, null)
                .andExpect(jsonPath("$.items[0].code").value("4413356600"))
                .andExpect(jsonPath("$.items[0].name").value("불당1동"));

        call(put("/users/me/region"), user, "{\"code\":\"4413356600\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.region.city").value("천안시"))
                .andExpect(jsonPath("$.verified").value(false));
        String cityCode = jdbc.queryForObject("SELECT region_city_code FROM user_regions WHERE region_code = '4413356600'",
                String.class);
        assertThat(cityCode).isEqualTo("44130");
    }

    @Test
    void 적재를_다시_해도_중복되지_않는다() throws Exception {
        loadBoundaries();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_dong", Integer.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_dong WHERE NOT ST_IsValid(geom)", Integer.class))
                .isZero();
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token, String body) throws Exception {
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    private String signup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"g%s@test.dev","password":"walk1234","nickname":"g%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return Objects.requireNonNull(JsonPath.read(res, "$.accessToken"));
    }
}
