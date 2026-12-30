package com.dangsanchaek.support;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;

/** 서버가 파일 내용을 검사하므로 테스트에서도 실제 사진을 쓴다. */
public final class TestImages {

    private TestImages() {
    }

    /** 숨은 정보가 없는 작은 사진. color 가 다르면 내용도 다르다 */
    public static byte[] plain(String format, int color) {
        BufferedImage image = new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB);
        for (int i = 0; i < 64; i++) image.setRGB(i % 8, i / 8, color);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            ImageIO.write(image, format, out);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }

    /** 촬영 위치(서울), 기기 이름, 방향이 든 사진: gps.jpg · progressive.jpg · gps.png · gps.webp · gps.heic */
    public static byte[] resource(String name) {
        try (InputStream in = TestImages.class.getResourceAsStream("/photos/" + name)) {
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
