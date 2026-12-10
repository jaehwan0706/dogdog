-- 동네를 현재 위치로 인증했는지(true), 목록에서 직접 골랐는지(false).
-- 이전에 설정한 동네는 모두 위치로 인증한 것이다.
ALTER TABLE user_regions ADD COLUMN verified BOOLEAN NOT NULL DEFAULT TRUE;
