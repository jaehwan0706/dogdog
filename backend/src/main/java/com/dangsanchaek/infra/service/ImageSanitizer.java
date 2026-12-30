package com.dangsanchaek.infra.service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.CRC32;

/**
 * 올린 파일이 실제 사진인지 내용으로 확인하고, 촬영 위치·기기 같은 숨은 정보를 지운다.
 * 사진을 다시 압축하지 않으므로 화질이 그대로고 메모리도 파일 크기만큼만 쓴다.
 * 사진이 돌아가지 않도록 방향 값만 남긴다. 이미 정리한 파일을 다시 넣으면 같은 결과가 나온다.
 */
final class ImageSanitizer {

    /** @param extension 실제 내용으로 판단한 형식 (jpg/png/webp/heic) */
    record CleanImage(String extension, byte[] bytes) {
    }

    /** 지원하지 않는 형식이거나 깨진 파일 */
    static final class InvalidImageException extends RuntimeException {
        InvalidImageException() {
            super("지원하지 않거나 깨진 사진");
        }
    }

    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
    private static final Set<String> PNG_KEEP = Set.of("IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB",
            "iCCP", "sBIT", "bKGD", "pHYs", "cICP", "mDCV", "cLLI", "acTL", "fcTL", "fdAT");
    private static final Set<String> WEBP_KEEP = Set.of("VP8 ", "VP8L", "ICCP", "ANIM", "ANMF", "ALPH");
    private static final Set<String> HEIC_BRANDS = Set.of("heic", "heix", "heim", "heis");
    private static final Set<String> HEIC_META_KEEP = Set.of("hdlr", "pitm", "iinf", "iloc", "iref", "iprp", "idat",
            "dinf", "grpl");
    private static final byte[] EXIF_HEADER = {'E', 'x', 'i', 'f', 0, 0};

    private ImageSanitizer() {
    }

    static CleanImage sanitize(byte[] in) {
        try {
            if (startsWith(in, 0, new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF})) return new CleanImage("jpg", jpeg(in));
            if (startsWith(in, 0, PNG_SIGNATURE)) return new CleanImage("png", png(in));
            if (in.length > 12 && "RIFF".equals(ascii(in, 0)) && "WEBP".equals(ascii(in, 8))) return new CleanImage("webp", webp(in));
            if (in.length > 12 && "ftyp".equals(ascii(in, 4))) return new CleanImage("heic", heic(in));
        } catch (IndexOutOfBoundsException | IllegalArgumentException e) {
            throw new InvalidImageException();
        }
        throw new InvalidImageException();
    }

    // ---------- JPEG ----------

    private static byte[] jpeg(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        out.write(in, 0, 2);
        boolean hasSize = false;
        boolean hasPixels = false;
        boolean exifWritten = false;
        int p = 2;
        while (true) {
            // 끝 표시 없이 잘린 사진도 화면에는 보이므로 끝 표시를 붙여 받아 준다
            if (p + 1 >= in.length) break;
            require(u8(in, p) == 0xFF);
            while (p < in.length && u8(in, p) == 0xFF) p++;
            if (p >= in.length) break;
            int marker = u8(in, p++);
            // 끝 표시 뒤에는 다른 사진이나 동영상이 붙어 있을 수 있고 거기에도 위치가 들어 있어 버린다
            if (marker == 0xD9) break;
            if (marker == 0x01 || marker >= 0xD0 && marker <= 0xD7) continue;
            if (hasPixels && p + 1 >= in.length) break;
            int end = p + u16(in, p);
            require(end >= p + 2);
            if (end > in.length) {
                require(hasPixels);
                break;
            }
            int body = p + 2;
            if (marker == 0xE1 && startsWith(in, body, EXIF_HEADER)) {
                int orientation = orientation(in, body + EXIF_HEADER.length, end);
                if (orientation > 1 && !exifWritten) {
                    byte[] tiff = tiffWithOrientation(orientation);
                    writeSegment(out, 0xE1, concat(EXIF_HEADER, tiff));
                    exifWritten = true;
                }
            } else if (keepsJpegSegment(in, marker, body)) {
                writeSegment(out, marker, Arrays.copyOfRange(in, body, end));
            }
            if (marker >= 0xC0 && marker <= 0xCF && marker != 0xC4 && marker != 0xC8 && marker != 0xCC) hasSize = true;
            p = end;
            if (marker == 0xDA) {
                require(hasSize);
                hasPixels = true;
                int scanEnd = p;
                while (scanEnd < in.length && !(u8(in, scanEnd) == 0xFF && scanEnd + 1 < in.length
                        && u8(in, scanEnd + 1) != 0 && !(u8(in, scanEnd + 1) >= 0xD0 && u8(in, scanEnd + 1) <= 0xD7))) {
                    scanEnd++;
                }
                out.write(in, p, scanEnd - p);
                p = scanEnd;
            }
        }
        require(hasPixels);
        out.write(0xFF);
        out.write(0xD9);
        return out.toByteArray();
    }

    /** 앱 정보(APPn)와 메모는 색상 표현에 필요한 것만 남긴다 */
    private static boolean keepsJpegSegment(byte[] in, int marker, int body) {
        if (marker == 0xFE) return false;
        if (marker < 0xE0 || marker > 0xEF) return true;
        return marker == 0xE0 && startsWith(in, body, "JFIF\0".getBytes(StandardCharsets.US_ASCII))
                || marker == 0xE2 && startsWith(in, body, "ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII))
                || marker == 0xEE && startsWith(in, body, "Adobe".getBytes(StandardCharsets.US_ASCII));
    }

    private static void writeSegment(ByteArrayOutputStream out, int marker, byte[] body) {
        out.write(0xFF);
        out.write(marker);
        out.write(body.length + 2 >> 8);
        out.write(body.length + 2);
        out.writeBytes(body);
    }

    // ---------- PNG ----------

    private static byte[] png(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        out.writeBytes(PNG_SIGNATURE);
        boolean hasPixels = false;
        int p = PNG_SIGNATURE.length;
        require("IHDR".equals(ascii(in, p + 4)));
        while (true) {
            int length = size(in, p);
            String type = ascii(in, p + 4);
            int end = Math.addExact(p + 12, length);
            require(end <= in.length);
            if (PNG_KEEP.contains(type)) {
                out.write(in, p, end - p);
            } else if ("eXIf".equals(type)) {
                int orientation = orientation(in, p + 8, end - 4);
                if (orientation > 1) writePngChunk(out, type, tiffWithOrientation(orientation));
            }
            if ("IDAT".equals(type)) hasPixels = true;
            p = end;
            if ("IEND".equals(type)) break;
        }
        require(hasPixels);
        return out.toByteArray();
    }

    private static void writePngChunk(ByteArrayOutputStream out, String type, byte[] body) {
        byte[] typed = concat(type.getBytes(StandardCharsets.US_ASCII), body);
        CRC32 crc = new CRC32();
        crc.update(typed);
        writeInt(out, body.length);
        out.writeBytes(typed);
        writeInt(out, (int) crc.getValue());
    }

    // ---------- WebP ----------

    private static byte[] webp(byte[] in) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
        out.write(in, 0, 12);
        boolean hasPixels = false;
        int flagsAt = -1;
        byte[] exif = null;
        int p = 12;
        int fileEnd = Math.addExact(8, sizeLittleEndian(in, 4));
        require(fileEnd <= in.length);
        while (p + 8 <= fileEnd) {
            String type = ascii(in, p);
            int length = sizeLittleEndian(in, p + 4);
            int end = Math.addExact(p + 8, length);
            require(end <= fileEnd);
            if ("VP8X".equals(type)) {
                flagsAt = out.size() + 8;
            } else if ("EXIF".equals(type)) {
                int tiff = p + 8 + (startsWith(in, p + 8, EXIF_HEADER) ? EXIF_HEADER.length : 0);
                int orientation = orientation(in, tiff, end);
                if (orientation > 1) exif = tiffWithOrientation(orientation);
            }
            if ("VP8X".equals(type) || WEBP_KEEP.contains(type)) {
                out.write(in, p, end - p);
                if (length % 2 == 1) out.write(0);
            }
            if (type.startsWith("VP8 ") || "VP8L".equals(type) || "ANMF".equals(type)) hasPixels = true;
            p = end + length % 2;
        }
        require(hasPixels);
        if (flagsAt < 0) exif = null;
        if (exif != null) {
            out.writeBytes("EXIF".getBytes(StandardCharsets.US_ASCII));
            writeIntLittleEndian(out, exif.length);
            out.writeBytes(exif);
        }
        byte[] result = out.toByteArray();
        if (flagsAt >= 0) result[flagsAt] = (byte) (result[flagsAt] & ~0x0C | (exif == null ? 0 : 0x08));
        int riffSize = result.length - 8;
        for (int i = 0; i < 4; i++) result[4 + i] = (byte) (riffSize >> 8 * i);
        return result;
    }

    // ---------- HEIC ----------

    /**
     * HEIC 는 파일 안에서 위치를 숫자로 가리키므로 길이를 바꾸지 않고 숨은 정보가 있던 자리만 덮어쓴다.
     */
    private static byte[] heic(byte[] in) {
        byte[] out = in.clone();
        boolean supported = false;
        boolean hasItems = false;
        boolean hasPixels = false;
        for (int p = 0; p < in.length; ) {
            Box box = box(in, p, in.length);
            switch (box.type()) {
                case "ftyp" -> {
                    for (int i = box.body(); i + 4 <= box.end(); i += 4) supported |= HEIC_BRANDS.contains(ascii(in, i));
                    require(!"avif".equals(ascii(in, box.body())));
                }
                case "meta" -> {
                    cleanHeicMeta(out, box);
                    hasItems = true;
                }
                case "mdat" -> hasPixels = true;
                default -> blank(out, box);
            }
            p = box.end();
        }
        require(supported && hasItems && hasPixels);
        return out;
    }

    private static void cleanHeicMeta(byte[] out, Box meta) {
        Set<Long> exifItems = new HashSet<>();
        Set<Long> otherItems = new HashSet<>();
        Box iloc = null;
        Box idat = null;
        boolean hasItemInfo = false;
        for (int p = meta.body() + 4; p < meta.end(); ) {
            Box box = box(out, p, meta.end());
            switch (box.type()) {
                case "iinf" -> {
                    readHeicItems(out, box, exifItems, otherItems);
                    hasItemInfo = true;
                }
                case "iloc" -> iloc = box;
                case "idat" -> idat = box;
                default -> {
                    if (!HEIC_META_KEEP.contains(box.type())) blank(out, box);
                }
            }
            p = box.end();
        }
        require(hasItemInfo && iloc != null);
        cleanHeicItems(out, iloc, idat, exifItems, otherItems);
    }

    private static void readHeicItems(byte[] in, Box iinf, Set<Long> exifItems, Set<Long> otherItems) {
        int p = iinf.body() + 4 + (u8(in, iinf.body()) == 0 ? 2 : 4);
        while (p < iinf.end()) {
            Box infe = box(in, p, iinf.end());
            require("infe".equals(infe.type()));
            int version = u8(in, infe.body());
            require(version == 2 || version == 3);
            int idSize = version == 2 ? 2 : 4;
            long id = unsigned(in, infe.body() + 4, idSize);
            String type = ascii(in, infe.body() + 4 + idSize + 2);
            if ("Exif".equals(type)) exifItems.add(id);
            else if ("mime".equals(type) || "uri ".equals(type)) otherItems.add(id);
            p = infe.end();
        }
    }

    private static void cleanHeicItems(byte[] out, Box iloc, Box idat, Set<Long> exifItems, Set<Long> otherItems) {
        int p = iloc.body();
        int version = u8(out, p);
        require(version <= 2);
        int offsetSize = u8(out, p + 4) >> 4;
        int lengthSize = u8(out, p + 4) & 15;
        int baseSize = u8(out, p + 5) >> 4;
        int indexSize = version == 0 ? 0 : u8(out, p + 5) & 15;
        int idSize = version == 2 ? 4 : 2;
        long count = unsigned(out, p + 6, idSize);
        p += 6 + idSize;
        for (long i = 0; i < count; i++) {
            require(p < iloc.end());
            long id = unsigned(out, p, idSize);
            p += idSize;
            int method = 0;
            if (version > 0) {
                method = u16(out, p) & 15;
                p += 2;
            }
            p += 2;
            long base = unsigned(out, p, baseSize);
            p += baseSize;
            int extents = u16(out, p);
            p += 2;
            for (int e = 0; e < extents; e++) {
                p += indexSize;
                long offset = unsigned(out, p, offsetSize);
                long length = unsigned(out, p + offsetSize, lengthSize);
                p += offsetSize + lengthSize;
                require(p <= iloc.end());
                boolean exif = exifItems.contains(id);
                if (!exif && !otherItems.contains(id)) continue;
                require(method <= 1 && length > 0 && (method == 0 || idat != null));
                long start = Math.addExact(Math.addExact(base, offset), method == 1 ? idat.body() : 0);
                long end = Math.addExact(start, length);
                require(start >= 0 && end <= (method == 1 ? idat.end() : out.length));
                if (exif) replaceHeicExif(out, (int) start, (int) end, e == 0);
                else Arrays.fill(out, (int) start, (int) end, (byte) ' ');
            }
        }
    }

    /** 앞 4바이트는 TIFF 가 시작하는 위치. 읽는 쪽이 오류로 보지 않도록 방향만 든 올바른 EXIF 를 남긴다 */
    private static void replaceHeicExif(byte[] out, int start, int end, boolean first) {
        byte[] exif = null;
        if (first && end - start >= 30) {
            long tiff = start + 4 + unsigned(out, start, 4);
            exif = tiffWithOrientation(tiff < end ? orientation(out, (int) tiff, end) : 1);
        }
        Arrays.fill(out, start, end, (byte) 0);
        if (exif != null) System.arraycopy(exif, 0, out, start + 4, exif.length);
    }

    /** 쓰지 않는 칸을 빈칸(free)으로 바꾼다 */
    private static void blank(byte[] out, Box box) {
        System.arraycopy("free".getBytes(StandardCharsets.US_ASCII), 0, out, box.start() + 4, 4);
        Arrays.fill(out, box.body(), box.end(), (byte) 0);
    }

    private record Box(int start, String type, int body, int end) {
    }

    private static Box box(byte[] in, int p, int limit) {
        long size = unsigned(in, p, 4);
        int header = 8;
        if (size == 1) {
            size = unsigned(in, p + 8, 8);
            header = 16;
        } else if (size == 0) {
            size = limit - p;
        }
        require(size >= header && size <= limit - p);
        return new Box(p, ascii(in, p + 4), p + header, p + (int) size);
    }

    // ---------- EXIF 방향 ----------

    /** TIFF 첫 목록에서 방향(1~8)을 찾는다. 없거나 읽을 수 없으면 1(그대로) */
    private static int orientation(byte[] in, int start, int end) {
        try {
            byte[] tiff = Arrays.copyOfRange(in, start, end);
            boolean little = tiff[0] == 'I';
            int list = (int) number(tiff, 4, 4, little);
            int count = (int) number(tiff, list, 2, little);
            for (int i = 0; i < count; i++) {
                int entry = list + 2 + i * 12;
                if (number(tiff, entry, 2, little) == 0x0112) {
                    int value = (int) number(tiff, entry + 8, 2, little);
                    return value >= 1 && value <= 8 ? value : 1;
                }
            }
        } catch (IndexOutOfBoundsException | IllegalArgumentException e) {
            return 1;
        }
        return 1;
    }

    private static byte[] tiffWithOrientation(int orientation) {
        return new byte[]{'M', 'M', 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte) orientation, 0, 0, 0, 0, 0, 0};
    }

    // ---------- 바이트 읽기 ----------

    private static void require(boolean condition) {
        if (!condition) throw new InvalidImageException();
    }

    private static boolean startsWith(byte[] in, int at, byte[] prefix) {
        return at + prefix.length <= in.length && Arrays.equals(in, at, at + prefix.length, prefix, 0, prefix.length);
    }

    private static String ascii(byte[] in, int at) {
        return new String(in, at, 4, StandardCharsets.ISO_8859_1);
    }

    private static int u8(byte[] in, int at) {
        return in[at] & 0xFF;
    }

    private static int u16(byte[] in, int at) {
        return u8(in, at) << 8 | u8(in, at + 1);
    }

    private static long unsigned(byte[] in, int at, int size) {
        return number(in, at, size, false);
    }

    private static long number(byte[] in, int at, int size, boolean little) {
        long value = 0;
        for (int i = 0; i < size; i++) value = value << 8 | u8(in, little ? at + size - 1 - i : at + i);
        return value;
    }

    private static int size(byte[] in, int at) {
        return toSize(number(in, at, 4, false));
    }

    private static int sizeLittleEndian(byte[] in, int at) {
        return toSize(number(in, at, 4, true));
    }

    private static int toSize(long value) {
        require(value < Integer.MAX_VALUE - 64);
        return (int) value;
    }

    private static void writeInt(ByteArrayOutputStream out, int value) {
        for (int shift = 24; shift >= 0; shift -= 8) out.write(value >> shift);
    }

    private static void writeIntLittleEndian(ByteArrayOutputStream out, int value) {
        for (int shift = 0; shift <= 24; shift += 8) out.write(value >> shift);
    }

    private static byte[] concat(byte[] first, byte[] second) {
        byte[] result = Arrays.copyOf(first, first.length + second.length);
        System.arraycopy(second, 0, result, first.length, second.length);
        return result;
    }
}
