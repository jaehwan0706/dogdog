-- 탈퇴한 회원은 소셜 연결 정보(provider, provider_id)를 남기지 않는다.
ALTER TABLE users ALTER COLUMN provider DROP NOT NULL;
UPDATE users SET provider = NULL, provider_id = NULL WHERE status = 'DELETED';
-- 구글 로그인 회원이 탈퇴할 때 구글 쪽 연결을 끊기(토큰 취소) 위해 Google refresh token 을 보관한다. 다른 로그인 방식은 null.
ALTER TABLE users ADD COLUMN google_refresh_token VARCHAR(1000);
