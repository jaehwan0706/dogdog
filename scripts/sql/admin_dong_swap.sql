-- 행정동 경계 교체. admin_dong_import(feature jsonb) 에 GeoJSON Feature 를 한 줄씩 넣은 뒤 실행한다.
-- 한 트랜잭션에서 기존 데이터를 모두 지우고 새로 넣으므로 다시 실행해도 안전하다.
-- PostGIS 함수가 search_path 에 있어야 한다 (import_admin_dong.sql 이 설정한다).
--
-- 이름 맞추기 (카카오로 저장된 기존 동네와 같게):
--   sigungu : 일반구는 '천안시서북구' → '천안시 서북구' 로 띄운다 (커뮤니티가 이 공백으로 시 단위로 묶는다)
--             세종은 '세종시' 대신 시도 이름 '세종특별자치시'
--   dong    : adm_nm '충청남도 천안시서북구 성정1동' 의 마지막 단어
BEGIN;

DO $$
DECLARE
    bad INT;
BEGIN
    -- 좌표계가 EPSG:4326(경도·위도)이 아니면 한국 범위를 벗어난다
    SELECT count(*) INTO bad FROM admin_dong_import
    WHERE NOT ST_Within(ST_SetSRID(ST_GeomFromGeoJSON(feature->>'geometry'), 4326),
                        ST_MakeEnvelope(124.0, 33.0, 132.0, 39.0, 4326));
    IF bad > 0 THEN
        RAISE EXCEPTION '한국 범위(EPSG:4326)를 벗어난 경계가 %건 있습니다. 좌표계를 확인하세요.', bad;
    END IF;
    SELECT count(*) INTO bad FROM admin_dong_import
    WHERE coalesce(length(feature->'properties'->>'adm_cd2'), 0) <> 10;
    IF bad > 0 THEN
        RAISE EXCEPTION '행정동 코드(adm_cd2)가 10자리가 아닌 항목이 %건 있습니다.', bad;
    END IF;
END $$;

DELETE FROM admin_dong;

INSERT INTO admin_dong (adm_cd, sido, sigungu, dong, geom)
SELECT p->>'adm_cd2',
       p->>'sidonm',
       CASE WHEN p->>'sido' = '36' OR coalesce(p->>'sggnm', '') = '' THEN p->>'sidonm'
            ELSE regexp_replace(p->>'sggnm', '^(.+시)(.+구)$', '\1 \2') END,
       regexp_replace(p->>'adm_nm', '^.*\s', ''),
       ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(g), 4326)), 3))
FROM (SELECT feature->'properties' AS p, feature->>'geometry' AS g FROM admin_dong_import) f;

COMMIT;
