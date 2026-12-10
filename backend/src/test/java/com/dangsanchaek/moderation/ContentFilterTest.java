package com.dangsanchaek.moderation;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.config.properties.ContentFilterProperties;
import com.dangsanchaek.moderation.service.ContentFilter;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ContentFilterTest {

    private final ContentFilter filter = new ContentFilter(new ContentFilterProperties(List.of("추가금칙어")));

    @Test
    void 금칙어가_있으면_막는다() {
        for (String text : List.of("마약 팝니다", "마 약 구해요", "마.약", "대마초 있어요", "조건만남 하실분",
                "씨발", "ㅅ ㅂ", "ＣＯＣＡＩＮＥ", "porn 링크", "바카라 사이트", "추가 금칙어")) {
            assertThatThrownBy(() -> filter.check(text)).as(text).isInstanceOf(BusinessException.class);
        }
    }

    @Test
    void 반려견_용품이나_평범한_말은_통과한다() {
        for (String text : List.of("마약방석 추천해요", "우리 강아지 마약 간식 좋아해요", "대마도 여행 갔어요",
                "산책 시발점이 어디예요?", "오늘 한강 산책 최고", "something special", "")) {
            assertThatCode(() -> filter.check(text)).as(text).doesNotThrowAnyException();
        }
    }

    @Test
    void 허용표현과_금칙어가_같이_있으면_막는다() {
        assertThatThrownBy(() -> filter.check("마약방석 사고 마약도 팝니다")).isInstanceOf(BusinessException.class);
    }

    @Test
    void null_은_건너뛴다() {
        assertThatCode(() -> filter.check((String) null, "제목")).doesNotThrowAnyException();
    }
}
