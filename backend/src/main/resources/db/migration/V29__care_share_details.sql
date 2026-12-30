-- 케어 품앗이 글에 돌봄이 끝나는 시간과 맡길 반려견을 적는다 (시작 시간은 meet_at 을 그대로 쓴다).
-- 예전 글과 예전 버전 앱에서 쓴 글은 NULL. 반려견을 지우면 글은 남고 반려견 정보만 빠진다.
ALTER TABLE posts ADD COLUMN care_end_at TIMESTAMP(6) NULL;
ALTER TABLE posts ADD COLUMN care_dog_id BIGINT NULL;
ALTER TABLE posts ADD CONSTRAINT fk_posts_care_dog FOREIGN KEY (care_dog_id) REFERENCES dogs (id) ON DELETE SET NULL;
CREATE INDEX idx_posts_care_dog ON posts (care_dog_id);
