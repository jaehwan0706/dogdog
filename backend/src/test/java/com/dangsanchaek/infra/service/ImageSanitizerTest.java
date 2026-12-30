package com.dangsanchaek.infra.service;

import com.dangsanchaek.infra.service.ImageSanitizer.CleanImage;
import com.dangsanchaek.infra.service.ImageSanitizer.InvalidImageException;
import com.dangsanchaek.support.TestImages;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ImageSanitizerTest {

    // 방향 6(오른쪽으로 90도)만 든 EXIF
    private static final String ORIENTATION_6 = new String(
            new byte[]{'M', 'M', 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6}, StandardCharsets.ISO_8859_1);

    @ParameterizedTest
    @ValueSource(strings = {"gps.jpg", "progressive.jpg", "gps.png", "gps.webp", "gps.heic"})
    void 촬영_위치와_기기_정보를_지우고_다시_넣어도_같다(String name) throws IOException {
        byte[] original = TestImages.resource(name);
        assertThat(text(original)).contains("SECRET", "2026:01:02");

        CleanImage cleaned = ImageSanitizer.sanitize(original);

        assertThat(cleaned.extension()).isEqualTo(name.substring(name.indexOf('.') + 1));
        assertThat(text(cleaned.bytes())).doesNotContain("SECRET", "2026:01:02");
        assertThat(ImageSanitizer.sanitize(cleaned.bytes()).bytes()).isEqualTo(cleaned.bytes());
        // 다른 도구로도 열어 볼 수 있게 남긴다 (build 폴더라 커밋되지 않음)
        Path out = Files.createDirectories(Path.of("build/cleaned-photos"));
        Files.write(out.resolve(name), cleaned.bytes());
    }

    @ParameterizedTest
    @ValueSource(strings = {"gps.jpg", "gps.png", "gps.webp"})
    void 사진이_돌아가지_않도록_방향은_남긴다(String name) {
        assertThat(text(ImageSanitizer.sanitize(TestImages.resource(name)).bytes())).contains(ORIENTATION_6);
    }

    @Test
    void 숨은_정보가_없는_사진은_그대로다() {
        for (String format : new String[]{"jpg", "png"}) {
            byte[] image = TestImages.plain(format, 0xFF8800);
            assertThat(ImageSanitizer.sanitize(image).bytes()).isEqualTo(image);
        }
    }

    @Test
    void 끝이_조금_잘린_JPEG_은_받아_준다() {
        byte[] image = TestImages.plain("jpg", 0xFF8800);
        assertThat(ImageSanitizer.sanitize(Arrays.copyOf(image, image.length - 2)).bytes()).isEqualTo(image);
    }

    @Test
    void 사진이_아니거나_앞부분만_흉내_낸_파일은_거절한다() {
        for (byte[] file : new byte[][]{
                {1}, "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8),
                {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2, 3},
                {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0},
                "RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.ISO_8859_1),
                "\0\0\0\30ftypisom\0\0\0\0isommp42".getBytes(StandardCharsets.ISO_8859_1),
                "GIF89a".getBytes(StandardCharsets.US_ASCII)}) {
            assertThatThrownBy(() -> ImageSanitizer.sanitize(file)).isInstanceOf(InvalidImageException.class);
        }
    }

    /** 일부러 망가뜨린 파일이 서버 오류나 멈춤으로 이어지지 않는지 */
    @ParameterizedTest
    @ValueSource(strings = {"gps.jpg", "progressive.jpg", "gps.png", "gps.webp", "gps.heic"})
    void 망가진_파일도_정상_처리하거나_거절한다(String name) {
        byte[] original = TestImages.resource(name);
        for (int length = 0; length < original.length; length++) sanitizeOrReject(Arrays.copyOf(original, length));
        for (int at = 0; at < original.length; at++) {
            for (byte value : new byte[]{0, 1, 0x7F, (byte) 0xFF}) {
                byte[] broken = original.clone();
                broken[at] = value;
                sanitizeOrReject(broken);
            }
        }
    }

    private static void sanitizeOrReject(byte[] file) {
        try {
            ImageSanitizer.sanitize(file);
        } catch (InvalidImageException expected) {
            // 거절
        }
    }

    private static String text(byte[] bytes) {
        return new String(bytes, StandardCharsets.ISO_8859_1);
    }
}
