-- 산책 하나에 여러 반려견을 연결한다. 기존 dog_id와 경로/시간/거리 기록은 그대로 유지한다.
CREATE TABLE walk_dogs (
    walk_id BIGINT NOT NULL,
    dog_id BIGINT NOT NULL,
    CONSTRAINT pk_walk_dogs PRIMARY KEY (walk_id, dog_id),
    CONSTRAINT fk_walk_dogs_walk FOREIGN KEY (walk_id) REFERENCES walks (id) ON DELETE CASCADE,
    CONSTRAINT fk_walk_dogs_dog FOREIGN KEY (dog_id) REFERENCES dogs (id) ON DELETE CASCADE
);

CREATE INDEX idx_walk_dogs_dog ON walk_dogs (dog_id);

INSERT INTO walk_dogs (walk_id, dog_id)
SELECT id, dog_id FROM walks WHERE dog_id IS NOT NULL;
