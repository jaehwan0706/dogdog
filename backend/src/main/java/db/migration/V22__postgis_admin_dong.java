package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * PostGIS 확장과 행정동 경계 테이블(admin_dong).
 * <p>
 * 경계 데이터(약 3,500개 행정동)는 크기가 커서 여기서 넣지 않고 scripts/import_admin_dong.sh 로 따로 적재한다.
 * PostgreSQL 이 아닌 DB(테스트용 H2)에서는 PostGIS 를 쓸 수 없어 아무것도 하지 않는다.
 * <p>
 * Supabase 는 확장을 extensions 스키마에 두므로 그곳에 설치하고, geometry 타입은 실제로 설치된 스키마 이름을 붙여 쓴다
 * (로컬 postgis/postgis 이미지는 public 에 이미 설치돼 있다). Java 마이그레이션이라 체크섬이 없다: 내용을 고치지 말 것.
 */
public class V22__postgis_admin_dong extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        Connection connection = context.getConnection();
        if (!"PostgreSQL".equals(connection.getMetaData().getDatabaseProductName())) return;
        try (Statement statement = connection.createStatement()) {
            statement.execute("CREATE SCHEMA IF NOT EXISTS extensions");
            statement.execute("CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions");
            String postgis = postgisSchema(statement);
            statement.execute("""
                    CREATE TABLE admin_dong (
                        adm_cd  VARCHAR(10) NOT NULL,
                        sido    VARCHAR(20) NOT NULL,
                        sigungu VARCHAR(30) NOT NULL,
                        dong    VARCHAR(30) NOT NULL,
                        geom    "%s".geometry(MultiPolygon, 4326) NOT NULL,
                        CONSTRAINT pk_admin_dong PRIMARY KEY (adm_cd)
                    )""".formatted(postgis));
            statement.execute("CREATE INDEX idx_admin_dong_geom ON admin_dong USING GIST (geom)");
            statement.execute("CREATE INDEX idx_admin_dong_names ON admin_dong (sido, sigungu)");
        }
    }

    private static String postgisSchema(Statement statement) throws SQLException {
        try (ResultSet rs = statement.executeQuery("""
                SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
                WHERE e.extname = 'postgis'""")) {
            if (!rs.next()) throw new IllegalStateException("PostGIS 확장이 설치되지 않았습니다.");
            return rs.getString(1).replace("\"", "\"\"");
        }
    }
}
