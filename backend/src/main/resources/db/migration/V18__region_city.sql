-- 커뮤니티 목록을 시 단위로 묶는다.
--   region_city_code : 일반구가 있는 시(천안시 동남구·서북구 등)는 시의 코드(행정동 코드 앞 4자리 + '0', 예: 44130),
--                      그 밖의 시·군·자치구는 시군구 코드 그대로
--   region_city      : 천안시 / 아산시 / 성동구
ALTER TABLE user_regions ADD COLUMN region_city_code VARCHAR(5);
ALTER TABLE user_regions ADD COLUMN region_city VARCHAR(30);
ALTER TABLE posts ADD COLUMN region_city_code VARCHAR(5);
ALTER TABLE posts ADD COLUMN region_city VARCHAR(30);

UPDATE user_regions SET
    region_city_code = CASE WHEN POSITION(' ' IN region_sigungu) > 0
                            THEN SUBSTRING(region_code, 1, 4) || '0' ELSE region_sigungu_code END,
    region_city      = CASE WHEN POSITION(' ' IN region_sigungu) > 0
                            THEN SUBSTRING(region_sigungu, 1, POSITION(' ' IN region_sigungu) - 1) ELSE region_sigungu END;
UPDATE posts SET
    region_city_code = CASE WHEN POSITION(' ' IN region_sigungu) > 0
                            THEN SUBSTRING(region_code, 1, 4) || '0' ELSE region_sigungu_code END,
    region_city      = CASE WHEN POSITION(' ' IN region_sigungu) > 0
                            THEN SUBSTRING(region_sigungu, 1, POSITION(' ' IN region_sigungu) - 1) ELSE region_sigungu END
WHERE region_code IS NOT NULL;

ALTER TABLE user_regions ALTER COLUMN region_city_code SET NOT NULL;
ALTER TABLE user_regions ALTER COLUMN region_city SET NOT NULL;

DROP INDEX idx_posts_region_sigungu;
CREATE INDEX idx_posts_region_city ON posts (region_city_code, id);
