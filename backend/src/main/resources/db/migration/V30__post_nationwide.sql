-- 자유게시판 글의 공개 범위. TRUE 면 전국 목록에도 나온다.
-- 예전 글은 "내 동네 이웃에게 보여요" 안내를 보고 쓴 글이라 동네에만 남긴다.
ALTER TABLE posts ADD COLUMN nationwide BOOLEAN DEFAULT FALSE NOT NULL;
