-- psql 로 실행한다 (import_admin_dong.sh 가 부른다). 변수: schema, min_count. 표준 입력으로 GeoJSONSeq 를 받는다
\set ON_ERROR_STOP on
\o /dev/null
SELECT set_config('search_path', :'schema' || ', extensions, public', false);

CREATE TEMP TABLE admin_dong_import (feature jsonb NOT NULL);
-- 한 줄이 Feature 하나(GeoJSONSeq). 백슬래시·탭이 그대로 들어가도록 쓰지 않는 문자를 구분자·따옴표로 둔다
\copy admin_dong_import (feature) FROM pstdin WITH (FORMAT csv, DELIMITER E'\x02', QUOTE E'\x01')

-- 파일이 잘렸거나 다른 파일이면 기존 데이터를 지우지 않고 멈춘다
SELECT set_config('admin_dong.min_count', :'min_count', false);
\o
DO $$
DECLARE
    n INT := (SELECT count(*) FROM admin_dong_import);
BEGIN
    IF n < current_setting('admin_dong.min_count')::int THEN
        RAISE EXCEPTION '행정동이 %건뿐입니다 (최소 %건). 파일을 확인하세요.', n, current_setting('admin_dong.min_count');
    END IF;
END $$;

\ir admin_dong_swap.sql

SELECT count(*) AS admin_dong, count(DISTINCT sido) AS sido, count(DISTINCT sido || sigungu) AS sigungu FROM admin_dong;
