package com.dangsanchaek.infra.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 업로드 이미지의 key 규칙 (저장소 구현과 무관하게 공통).
 * key 는 "{폴더}/{UUID}.{확장자}" 형식만 허용해 경로 조작을 막는다.
 */
final class ImageFiles {

    private static final Map<String, String> IMAGE_EXTENSIONS = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png",
            "image/webp", "webp",
            "image/heic", "heic");
    private static final Map<String, String> CONTENT_TYPES = Map.of(
            "jpg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp",
            "heic", "image/heic");
    private static final Pattern KEY_PATTERN = Pattern.compile("[a-z-]+/[0-9a-f-]{36}\\.(jpg|png|webp|heic)");

    private ImageFiles() {
    }

    /** 업로드 파일을 검사하고 새 key 를 만든다. 비었거나 이미지가 아니면 BusinessException. */
    static String newKey(String directory, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.IMAGE_REQUIRED);
        }
        String extension = IMAGE_EXTENSIONS.get(String.valueOf(file.getContentType()).toLowerCase());
        if (extension == null) {
            throw new BusinessException(ErrorCode.UNSUPPORTED_IMAGE_TYPE);
        }
        return directory + "/" + UUID.randomUUID() + "." + extension;
    }

    static boolean isValidKey(String key) {
        return key != null && KEY_PATTERN.matcher(key).matches();
    }

    static String contentType(String key) {
        return CONTENT_TYPES.get(key.substring(key.lastIndexOf('.') + 1));
    }
}
