package com.dangsanchaek.infra.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 업로드 이미지의 key 규칙 (저장소 구현과 무관하게 공통).
 * key 는 "{폴더}/{UUID}.{확장자}" 형식만 허용해 경로 조작을 막는다.
 */
final class ImageFiles {

    private static final Map<String, String> CONTENT_TYPES = Map.of(
            "jpg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp",
            "heic", "image/heic");
    private static final Pattern KEY_PATTERN = Pattern.compile("[a-z-]+/[0-9a-f-]{36}\\.(jpg|png|webp|heic)");

    private ImageFiles() {
    }

    record NewImage(String key, byte[] bytes) {
    }

    /** 업로드 파일을 내용으로 검사하고 숨은 정보를 지워 새 key 와 함께 돌려준다. 비었거나 사진이 아니면 BusinessException. */
    static NewImage prepare(String directory, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.IMAGE_REQUIRED);
        }
        // 사진이라고 보낸 파일만 받고, 실제 형식은 내용으로 다시 판단한다
        if (!String.valueOf(file.getContentType()).toLowerCase().startsWith("image/")) {
            throw new BusinessException(ErrorCode.UNSUPPORTED_IMAGE_TYPE);
        }
        try {
            ImageSanitizer.CleanImage image = ImageSanitizer.sanitize(file.getBytes());
            return new NewImage(directory + "/" + UUID.randomUUID() + "." + image.extension(), image.bytes());
        } catch (ImageSanitizer.InvalidImageException e) {
            throw new BusinessException(ErrorCode.UNSUPPORTED_IMAGE_TYPE);
        } catch (IOException e) {
            throw new UncheckedIOException("업로드한 사진을 읽지 못함", e);
        }
    }

    static boolean isValidKey(String key) {
        return key != null && KEY_PATTERN.matcher(key).matches();
    }

    static String contentType(String key) {
        return CONTENT_TYPES.get(key.substring(key.lastIndexOf('.') + 1));
    }
}
