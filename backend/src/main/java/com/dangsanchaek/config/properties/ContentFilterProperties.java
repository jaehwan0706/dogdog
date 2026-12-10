package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * @param extraBannedWords 파일 목록 외에 더 막을 말 (운영 중 급할 때 환경변수로 추가)
 */
@ConfigurationProperties("app.content-filter")
public record ContentFilterProperties(List<String> extraBannedWords) {
    public ContentFilterProperties {
        extraBannedWords = extraBannedWords == null ? List.of()
                : extraBannedWords.stream().filter(word -> word != null && !word.isBlank()).toList();
    }
}
