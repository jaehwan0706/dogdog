package com.dangsanchaek.moderation.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.ContentFilterProperties;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

/**
 * 글·댓글·닉네임의 금칙어 검사 (욕설, 성인, 마약, 도박).
 * 띄어쓰기·기호·숫자를 끼워 넣어 피하는 것("마 약", "마.약")을 막으려고 글자만 남겨 비교한다.
 * 그러면 "마약방석"(반려견 방석 이름)처럼 멀쩡한 말도 걸리므로, 허용 표현을 먼저 지운 뒤 검사한다.
 * 목록: resources/moderation/banned-words.txt, allowed-words.txt (한 줄에 하나, # 은 주석).
 * 운영 중 급히 더할 말은 환경변수 CONTENT_FILTER_EXTRA_BANNED_WORDS (쉼표 구분) 로 넣는다.
 */
@Component
public class ContentFilter {

    private final List<String> banned;
    private final List<String> allowed;

    public ContentFilter(ContentFilterProperties properties) {
        this.banned = Stream.concat(readWords("moderation/banned-words.txt").stream(),
                        properties.extraBannedWords().stream())
                .map(ContentFilter::normalize).filter(word -> !word.isEmpty()).distinct().toList();
        // 긴 표현부터 지워야 "마약방석"을 지우기 전에 "마약"이 남는 일이 없다
        this.allowed = readWords("moderation/allowed-words.txt").stream()
                .map(ContentFilter::normalize).filter(word -> !word.isEmpty()).distinct()
                .sorted((a, b) -> b.length() - a.length()).toList();
    }

    /** 금칙어가 있으면 CONTENT_NOT_ALLOWED. null 은 건너뛴다 (부분 수정에서 바꾸지 않는 칸). */
    public void check(String... texts) {
        for (String text : texts) {
            if (text != null && containsBanned(text)) {
                throw new BusinessException(ErrorCode.CONTENT_NOT_ALLOWED);
            }
        }
    }

    boolean containsBanned(String text) {
        String normalized = normalize(text);
        for (String word : allowed) {
            normalized = normalized.replace(word, " ");
        }
        for (String word : banned) {
            if (normalized.contains(word)) return true;
        }
        return false;
    }

    /** 전각·호환 글자를 보통 글자로 바꾸고, 한글·영문 소문자만 남긴다 (허용 표현을 지운 자리의 공백은 남긴다). */
    static String normalize(String text) {
        String folded = Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        StringBuilder out = new StringBuilder(folded.length());
        folded.codePoints().forEach(cp -> {
            if (isHangul(cp) || (cp >= 'a' && cp <= 'z')) out.appendCodePoint(cp);
        });
        return out.toString();
    }

    private static boolean isHangul(int cp) {
        // 완성형 음절 + 자음·모음(ㅅㅂ 같은 줄임말. NFKC 를 거치면 첫가끝 자모 0x1100~ 로 바뀐다)
        return (cp >= 0xAC00 && cp <= 0xD7A3) || (cp >= 0x3131 && cp <= 0x318E) || (cp >= 0x1100 && cp <= 0x11FF);
    }

    private static List<String> readWords(String path) {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            List<String> words = new ArrayList<>();
            Arrays.stream(new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\\R"))
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .forEach(words::add);
            return words;
        } catch (IOException e) {
            throw new IllegalStateException("금칙어 목록을 읽지 못했습니다: " + path, e);
        }
    }
}
