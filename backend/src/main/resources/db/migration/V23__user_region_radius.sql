-- 커뮤니티 동네 범위(반경, km). 당근마켓처럼 내 동네에서 설정한 거리 안의 다른 동네 글도 함께 보기 위함.
-- 기본값 5km (설정 화면에서 바꿀 수 있다).
ALTER TABLE user_regions ADD COLUMN radius_km DOUBLE PRECISION NOT NULL DEFAULT 5.0;
