package com.dangsanchaek.infra.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.StorageProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.io.InputStreamResource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.util.Arrays;
import java.net.URI;

/**
 * S3 호환 저장소 (운영: Supabase Storage 의 비공개 버킷). app.storage.s3.bucket 이 있을 때 LocalFileStorage 대신 쓴다.
 * 파일은 버킷을 공개하지 않고, 지금처럼 서명된 /files/... 주소로 이 서버를 거쳐 내려준다 (앱 수정 없음).
 */
@Slf4j
@Component
@ConditionalOnExpression("!'${app.storage.s3.bucket:}'.isBlank()")
public class S3FileStorage implements FileStorage {

    private final S3Client s3;
    private final String bucket;
    private final FileUrlSigner signer;

    @Autowired
    public S3FileStorage(StorageProperties storage, FileUrlSigner signer) {
        this(createClient(storage.s3()), storage.s3().bucket(), signer);
    }

    S3FileStorage(S3Client s3, String bucket, FileUrlSigner signer) {
        this.s3 = s3;
        this.bucket = bucket;
        this.signer = signer;
    }

    @Override
    public String saveImage(String directory, MultipartFile file) {
        ImageFiles.NewImage image = ImageFiles.prepare(directory, file);
        try {
            put(image.key(), image.bytes());
        } catch (SdkException e) {
            throw new IllegalStateException("이미지 저장 실패: " + image.key(), e);
        }
        return image.key();
    }

    @Override
    public CleanupResult cleanMetadata(String key, boolean apply) {
        if (!ImageFiles.isValidKey(key)) return CleanupResult.FAILED;
        try {
            byte[] original = s3.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(key).build()).asByteArray();
            byte[] cleaned = ImageSanitizer.sanitize(original).bytes();
            if (Arrays.equals(original, cleaned)) return CleanupResult.CLEAN;
            if (apply) put(key, cleaned);
            return CleanupResult.FOUND;
        } catch (SdkException | ImageSanitizer.InvalidImageException e) {
            log.warn("사진 정리 실패: {} ({})", key, e.getClass().getSimpleName());
            return CleanupResult.FAILED;
        }
    }

    private void put(String key, byte[] bytes) {
        s3.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType(ImageFiles.contentType(key)).build(),
                RequestBody.fromBytes(bytes));
    }

    @Override
    public void delete(String key) {
        if (!ImageFiles.isValidKey(key)) return;
        try {
            s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (SdkException e) {
            // 파일이 남아도 기능에는 영향이 없으므로 로그만 남긴다
            log.warn("이미지 삭제 실패: {}", key, e);
        }
    }

    @Override
    public String signedUrl(String key) {
        return signer.signedUrl(key);
    }

    @Override
    public StoredFile open(String key, long expires, String signature) {
        if (!signer.verify(key, expires, signature)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        try {
            ResponseInputStream<GetObjectResponse> object =
                    s3.getObject(GetObjectRequest.builder().bucket(bucket).key(key).build());
            return new StoredFile(new InputStreamResource(object), ImageFiles.contentType(key));
        } catch (NoSuchKeyException e) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
    }

    private static S3Client createClient(StorageProperties.S3 config) {
        require(config.endpoint(), "SUPABASE_STORAGE_ENDPOINT");
        require(config.region(), "SUPABASE_STORAGE_REGION");
        require(config.accessKey(), "SUPABASE_STORAGE_ACCESS_KEY");
        require(config.secretKey(), "SUPABASE_STORAGE_SECRET_KEY");
        return S3Client.builder()
                .endpointOverride(URI.create(config.endpoint().strip()))
                .region(Region.of(config.region().strip()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(config.accessKey().strip(), config.secretKey().strip())))
                // Supabase 등 S3 호환 저장소: 경로 방식 주소, 필요할 때만 체크섬 (새 기본 체크섬을 지원하지 않는 곳이 있음)
                .forcePathStyle(true)
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .build();
    }

    /** 버킷만 넣고 나머지를 빠뜨리면 서버를 켤 때 어떤 값이 없는지 바로 알려준다. */
    private static void require(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("사진 저장소 환경변수 " + name + " 이(가) 없습니다.");
        }
    }
}
