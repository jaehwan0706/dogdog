package com.dangsanchaek.infra.service;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/** 설정에 따라 저장소가 바뀌는지: 버킷이 없으면 로컬 디스크, 있으면 S3 호환 저장소(Supabase Storage). */
class FileStorageSelectionTest {

    @Nested
    @SpringBootTest
    @ActiveProfiles("test")
    class 버킷이_없으면 {
        @Autowired
        FileStorage fileStorage;

        @Test
        void 로컬_디스크에_저장한다() {
            assertThat(fileStorage).isInstanceOf(LocalFileStorage.class);
        }
    }

    @Nested
    @SpringBootTest(properties = {
            "app.storage.s3.endpoint=https://example.storage.test/storage/v1/s3",
            "app.storage.s3.region=ap-southeast-1",
            "app.storage.s3.bucket=uploads",
            "app.storage.s3.access-key=test-access",
            "app.storage.s3.secret-key=test-secret",
    })
    @ActiveProfiles("test")
    class 버킷이_있으면 {
        @Autowired
        FileStorage fileStorage;

        @Test
        void S3_호환_저장소에_저장한다() {
            assertThat(fileStorage).isInstanceOf(S3FileStorage.class);
        }
    }
}
