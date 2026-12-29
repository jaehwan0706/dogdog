package com.dangsanchaek;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 건강 기록: 저장·수정·삭제, 기기 기록 옮기기, 반려견 삭제·탈퇴 정리 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class HealthRecordFlowTest extends PostLaunchTestSupport {

    private static final String VOMIT = """
            {"vomiting":true,"vomitType":"노란 위액","vomitCount":2,"appetite":"reduced","stool":null,"energy":"low","treatment":false,"memo":"%s"}""";

    @Test
    void 저장하고_고치고_지운다_남의_반려견은_볼_수_없다() throws Exception {
        Member owner = signup();
        Member other = signup();
        int dog = createDog(owner, "콩이");
        String path = "/dogs/" + dog + "/health-records";

        call(put(path + "/2026-12-01"), owner, VOMIT.formatted("아침")).andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value("2026-12-01")).andExpect(jsonPath("$.vomitCount").value(2));
        call(put(path + "/2026-12-01"), owner, VOMIT.formatted("저녁")).andExpect(status().isOk());
        call(put(path + "/2026-11-30"), owner, VOMIT.formatted("지난달")).andExpect(status().isOk());

        // 같은 날은 한 건, 고른 달만
        fetch(path + "?month=2026-12", owner).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].memo").value("저녁")).andExpect(jsonPath("$[0].vomitType").value("노란 위액"));

        fetch(path + "?month=2026-12", other).andExpect(status().isNotFound());
        call(put(path + "/2026-12-02"), other, VOMIT.formatted("x")).andExpect(status().isNotFound());
        call(delete(path + "/2026-12-01"), other, null).andExpect(status().isNotFound());
        fetch(path + "?month=2026-12", null).andExpect(status().isUnauthorized());

        call(delete(path + "/2026-12-01"), owner, null).andExpect(status().isNoContent());
        call(delete(path + "/2026-12-01"), owner, null).andExpect(status().isNoContent());
        fetch(path + "?month=2026-12", owner).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void 입력값을_검증한다() throws Exception {
        Member owner = signup();
        String path = "/dogs/" + createDog(owner, "콩이") + "/health-records";
        call(put(path + "/" + LocalDate.now().plusDays(2)), owner, VOMIT.formatted("미래")).andExpect(status().isBadRequest());
        call(put(path + "/2026-12-01"), owner, VOMIT.formatted("가".repeat(501))).andExpect(status().isBadRequest());
        call(put(path + "/2026-12-01"), owner, VOMIT.formatted("x").replace("reduced", "many")).andExpect(status().isBadRequest());
        call(put(path + "/2026-12-01"), owner, "{}").andExpect(status().isBadRequest());
        fetch(path + "?month=12월", owner).andExpect(status().isBadRequest());
    }

    @Test
    void 기기_기록_옮기기는_여러_번_해도_같고_서버_기록을_덮어쓰지_않는다() throws Exception {
        Member owner = signup();
        String path = "/dogs/" + createDog(owner, "콩이") + "/health-records";
        call(put(path + "/2026-12-01"), owner, VOMIT.formatted("서버")).andExpect(status().isOk());
        String body = "{\"records\":[{\"date\":\"2026-12-01\",\"record\":%s},{\"date\":\"2026-12-02\",\"record\":%s}]}"
                .formatted(VOMIT.formatted("기기"), VOMIT.formatted("기기"));

        call(post(path + "/import"), owner, body).andExpect(status().isOk()).andExpect(jsonPath("$.imported").value(1));
        call(post(path + "/import"), owner, body).andExpect(status().isOk()).andExpect(jsonPath("$.imported").value(0));
        fetch(path + "?month=2026-12", owner).andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].memo").value("서버")).andExpect(jsonPath("$[1].memo").value("기기"));
    }

    @Test
    void 반려견을_지우거나_탈퇴하면_기록도_지워진다() throws Exception {
        Member owner = signup();
        int first = createDog(owner, "콩이");
        int second = createDog(owner, "보리");
        for (int dog : new int[]{first, second}) {
            call(put("/dogs/" + dog + "/health-records/2026-12-01"), owner, VOMIT.formatted("x")).andExpect(status().isOk());
        }
        call(delete("/dogs/" + first), owner, null).andExpect(status().isNoContent());
        assertThat(count(first)).isZero();
        assertThat(count(second)).isOne();
        call(delete("/users/me"), owner, null).andExpect(status().isNoContent());
        assertThat(count(second)).isZero();
    }

    private int count(int dogId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM dog_health_records WHERE dog_id = ?", Integer.class, dogId);
    }
}
