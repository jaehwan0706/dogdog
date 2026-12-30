package com.dangsanchaek;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 공지는 관리자만 쓰고 고치고 지우며, 회원은 읽기만 한다 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NoticeFlowTest extends PostLaunchTestSupport {

    @Test
    void 관리자가_쓴_공지를_회원은_읽기만_한다() throws Exception {
        Member admin = signupAdmin();
        Member member = signup();

        int first = id(call(post("/admin/notices"), admin, notice("첫 공지", "내용")).andExpect(status().isCreated()));
        int second = id(call(post("/admin/notices"), admin, notice(" 약관 안내 ", "1월 7일부터\\n적용돼요")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("약관 안내")));

        fetch("/notices?size=1", member).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(second))
                .andExpect(jsonPath("$.hasNext").value(true));
        fetch("/notices/" + second, member).andExpect(jsonPath("$.content").value("1월 7일부터\n적용돼요"));
        fetch("/notices", null).andExpect(status().isUnauthorized());

        call(post("/admin/notices"), member, notice("제목", "내용")).andExpect(status().isForbidden());
        call(put("/admin/notices/" + first), member, notice("제목", "내용")).andExpect(status().isForbidden());
        call(delete("/admin/notices/" + first), member, null).andExpect(status().isForbidden());
        call(post("/notices"), member, notice("제목", "내용")).andExpect(status().is4xxClientError());

        call(put("/admin/notices/" + second), admin, notice("약관 변경 안내", "새 내용")).andExpect(status().isOk());
        fetch("/notices/" + second, member).andExpect(jsonPath("$.title").value("약관 변경 안내"))
                .andExpect(jsonPath("$.content").value("새 내용"));

        call(delete("/admin/notices/" + second), admin, null).andExpect(status().isNoContent());
        fetch("/notices/" + second, member).andExpect(status().isNotFound());
        call(put("/admin/notices/" + second), admin, notice("제목", "내용")).andExpect(status().isNotFound());
        call(delete("/admin/notices/" + first), admin, null).andExpect(status().isNoContent());
    }

    @Test
    void 제목과_내용이_비었거나_너무_길면_저장하지_않는다() throws Exception {
        Member admin = signupAdmin();
        call(post("/admin/notices"), admin, notice(" ", "내용")).andExpect(status().isBadRequest());
        call(post("/admin/notices"), admin, notice("제목", "")).andExpect(status().isBadRequest());
        call(post("/admin/notices"), admin, notice("가".repeat(101), "내용")).andExpect(status().isBadRequest());
        call(post("/admin/notices"), admin, notice("제목", "가".repeat(5001))).andExpect(status().isBadRequest());
    }

    private static String notice(String title, String content) {
        return "{\"title\":\"%s\",\"content\":\"%s\"}".formatted(title, content);
    }
}
