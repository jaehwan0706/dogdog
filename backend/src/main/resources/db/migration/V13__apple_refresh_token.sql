-- Apple 로그인 회원이 탈퇴할 때 애플 쪽 연결을 끊기(토큰 취소) 위해 Apple refresh token 을 보관한다.
-- (App Store 심사 가이드라인 5.1.1(v)). 다른 로그인 방식은 null.
ALTER TABLE users ADD COLUMN apple_refresh_token VARCHAR(500);
