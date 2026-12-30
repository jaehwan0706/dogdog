package com.dangsanchaek.region.service;

import com.dangsanchaek.region.domain.Region;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;
import java.util.Optional;

/**
 * admin_dong(행정동 경계, scripts/import_admin_dong.sh 로 적재)에서 찾는다.
 * <p>
 * 쿼리가 ST_Contains 하나뿐이라 Hibernate Spatial 대신 JDBC 네이티브 쿼리를 쓴다 (의존성·엔티티 geometry 매핑 불필요).
 * Supabase 는 PostGIS 를 extensions 스키마에 두고 앱 연결의 search_path 는 dangsanchaek 이라,
 * PostGIS 함수에 실제 설치된 스키마 이름을 붙인다.
 */
public class PostgisRegionDirectory implements RegionDirectory {

    private static final RowMapper<Region> REGION = (rs, i) ->
            new Region(rs.getString("adm_cd"), rs.getString("sido"), rs.getString("sigungu"), rs.getString("dong"));
    private static final RowMapper<RegionOption> OPTION = (rs, i) ->
            new RegionOption(rs.getString("code"), rs.getString("name"));

    private final JdbcTemplate jdbc;
    private final String resolveSql;
    private final String nearbySql;

    public PostgisRegionDirectory(JdbcTemplate jdbc, String postgisSchema) {
        this.jdbc = jdbc;
        String s = '"' + postgisSchema.replace("\"", "\"\"") + '"';
        this.resolveSql = """
                SELECT adm_cd, sido, sigungu, dong FROM admin_dong
                WHERE %1$s.ST_Contains(geom, %1$s.ST_SetSRID(%1$s.ST_MakePoint(?, ?), 4326))
                ORDER BY adm_cd LIMIT 1""".formatted(s);
        // 반경(km)은 geography 로 캐스트해 미터 단위로 비교한다. 중심은 그 행정동 geometry 의 중심점
        this.nearbySql = """
                SELECT adm_cd FROM admin_dong
                WHERE %1$s.ST_DWithin(
                    geom::%1$s.geography,
                    (SELECT %1$s.ST_Centroid(geom) FROM admin_dong WHERE adm_cd = ?)::%1$s.geography,
                    ?
                )""".formatted(s);
    }

    @Override
    public Optional<Region> resolve(double latitude, double longitude) {
        // ST_MakePoint 는 (경도, 위도) 순서
        return jdbc.query(resolveSql, REGION, longitude, latitude).stream().findFirst();
    }

    @Override
    public Optional<Region> findByCode(String code) {
        return jdbc.query("SELECT adm_cd, sido, sigungu, dong FROM admin_dong WHERE adm_cd = ?", REGION, code)
                .stream().findFirst();
    }

    @Override
    public List<String> nearbyCodes(String code, double radiusKm) {
        List<String> codes = jdbc.queryForList(nearbySql, String.class, code, radiusKm * 1000);
        return codes.isEmpty() ? List.of(code) : codes;
    }

    @Override
    public List<RegionOption> sidos() {
        return jdbc.query("""
                SELECT MIN(LEFT(adm_cd, 2)) AS code, sido AS name FROM admin_dong
                GROUP BY sido ORDER BY code""", OPTION);
    }

    @Override
    public List<RegionOption> sigungus(String sido) {
        return jdbc.query("""
                SELECT MIN(LEFT(adm_cd, 5)) AS code, sigungu AS name FROM admin_dong WHERE sido = ?
                GROUP BY sigungu ORDER BY name""", OPTION, sido);
    }

    @Override
    public List<RegionOption> dongs(String sido, String sigungu) {
        return jdbc.query("""
                SELECT adm_cd AS code, dong AS name FROM admin_dong WHERE sido = ? AND sigungu = ?
                ORDER BY dong""", OPTION, sido, sigungu);
    }
}
