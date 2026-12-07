-- 동네 커뮤니티: 회원의 동네(행정동)와 게시글의 동네.
-- 동네는 앱이 보낸 현재 좌표를 행정동으로 바꿔 저장하고, 좌표 자체는 저장하지 않는다.
--   region_code         : 행정동 코드 10자리 (예: 4413162000)
--   region_sigungu_code : 시군구 코드 5자리 (행정동 코드 앞 5자리)
CREATE TABLE user_regions (
    user_id             BIGINT       NOT NULL,
    region_code         VARCHAR(10)  NOT NULL,
    region_sigungu_code VARCHAR(5)   NOT NULL,
    region_sido         VARCHAR(20)  NOT NULL,
    region_sigungu      VARCHAR(30)  NOT NULL,
    region_dong         VARCHAR(30)  NOT NULL,
    created_at          TIMESTAMP(6) NOT NULL,
    updated_at          TIMESTAMP(6) NOT NULL,
    CONSTRAINT pk_user_regions PRIMARY KEY (user_id),
    CONSTRAINT fk_user_regions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- 글을 쓸 때 작성자의 동네를 복사한다. 이 기능 이전의 글은 NULL 이라 동네 목록에 나오지 않는다.
ALTER TABLE posts ADD COLUMN region_code VARCHAR(10);
ALTER TABLE posts ADD COLUMN region_sigungu_code VARCHAR(5);
ALTER TABLE posts ADD COLUMN region_sido VARCHAR(20);
ALTER TABLE posts ADD COLUMN region_sigungu VARCHAR(30);
ALTER TABLE posts ADD COLUMN region_dong VARCHAR(30);
CREATE INDEX idx_posts_region ON posts (region_code, id);
CREATE INDEX idx_posts_region_sigungu ON posts (region_sigungu_code, id);

-- post_images.image_url 에는 이제 업로드한 사진의 key(post-images/{uuid}.jpg)를 저장한다. 응답할 때 서명 URL 로 바꾼다.
