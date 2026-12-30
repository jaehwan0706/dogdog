package com.dangsanchaek.infra.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.StorageProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

/**
 * 서버 로컬 디스크 저장소 (로컬 개발·테스트용). app.storage.s3.bucket 이 비어 있을 때만 쓴다.
 * 운영(Render)은 디스크가 재배포·재시작 때 지워지므로 S3FileStorage(Supabase Storage)를 쓴다.
 */
@Slf4j
@Component
@ConditionalOnExpression("'${app.storage.s3.bucket:}'.isBlank()")
public class LocalFileStorage implements FileStorage {

    private final Path root;
    private final FileUrlSigner signer;

    public LocalFileStorage(StorageProperties storage, FileUrlSigner signer) {
        this.root = Path.of(storage.localDir()).toAbsolutePath().normalize();
        this.signer = signer;
    }

    @Override
    public String saveImage(String directory, MultipartFile file) {
        ImageFiles.NewImage image = ImageFiles.prepare(directory, file);
        String key = image.key();
        Path target = resolve(key);
        try {
            Files.createDirectories(target.getParent());
            Files.write(target, image.bytes());
        } catch (IOException e) {
            throw new IllegalStateException("이미지 저장 실패: " + key, e);
        }
        return key;
    }

    @Override
    public void delete(String key) {
        if (!ImageFiles.isValidKey(key)) return;
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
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
        Path path = signer.verify(key, expires, signature) ? resolve(key) : null;
        if (path == null || !Files.isRegularFile(path)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        return new StoredFile(new FileSystemResource(path), ImageFiles.contentType(key));
    }

    @Override
    public CleanupResult cleanMetadata(String key, boolean apply) {
        if (!ImageFiles.isValidKey(key)) return CleanupResult.FAILED;
        Path path = resolve(key);
        try {
            byte[] original = Files.readAllBytes(path);
            byte[] cleaned = ImageSanitizer.sanitize(original).bytes();
            if (Arrays.equals(original, cleaned)) return CleanupResult.CLEAN;
            if (apply) Files.write(path, cleaned);
            return CleanupResult.FOUND;
        } catch (IOException | ImageSanitizer.InvalidImageException e) {
            log.warn("사진 정리 실패: {} ({})", key, e.getClass().getSimpleName());
            return CleanupResult.FAILED;
        }
    }

    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        return path;
    }
}
