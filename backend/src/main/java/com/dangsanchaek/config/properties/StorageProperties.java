package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * @param localDir 업로드 파일을 저장할 서버 로컬 폴더 (상대 경로면 서버 실행 위치 기준). s3.bucket 이 비어 있을 때만 쓴다
 * @param urlTtl   서명된 파일 URL 의 유효 시간. 지나면 목록을 다시 조회해 새 URL 을 받아야 한다
 * @param s3       S3 호환 저장소(운영: Supabase Storage). bucket 이 있으면 로컬 디스크 대신 이 저장소를 쓴다
 */
@ConfigurationProperties("app.storage")
public record StorageProperties(String localDir, Duration urlTtl, S3 s3) {

    public StorageProperties {
        if (localDir == null || localDir.isBlank()) localDir = "uploads";
        if (urlTtl == null) urlTtl = Duration.ofHours(1);
        if (s3 == null) s3 = new S3(null, null, null, null, null);
    }

    /**
     * @param endpoint  S3 API 주소 (Supabase: Project Settings → Storage → S3 Connection 의 Endpoint)
     * @param region    리전 (예: ap-southeast-1)
     * @param bucket    버킷 이름 (예: uploads)
     * @param accessKey S3 Access key ID
     * @param secretKey S3 Secret access key
     */
    public record S3(String endpoint, String region, String bucket, String accessKey, String secretKey) {
    }
}
