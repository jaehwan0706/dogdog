package com.dangsanchaek;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 이용 단계 집계와 앱 오류 수집. 개인정보를 남기지 않는지도 본다. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class InsightFlowTest extends PostLaunchTestSupport {

    @Test
    void 가입_등록_첫산책_재방문을_센다() throws Exception {
        // 같은 DB 를 쓰는 다른 테스트의 회원이 섞이지 않게 비켜 둔다
        jdbc.update("UPDATE users SET created_at = ?", Timestamp.valueOf("2020-01-01 00:00:00"));
        jdbc.update("DELETE FROM user_visits");
        LocalDate today = LocalDate.now();

        Member returned = signup();
        createDog(returned, "콩이");
        int walk = id(call(post("/walks/start"), returned, null));
        call(patch("/walks/" + walk + "/end"), returned, null).andExpect(status().isOk());
        jdbc.update("UPDATE walks SET distance_meters = 300 WHERE id = ?", walk); // 50m 미만은 세지 않는다
        Member lost = signup();
        createDog(lost, "보리");
        call(post("/walks/start"), lost, null).andExpect(status().isCreated()); // 끝내지 않은 산책은 세지 않는다
        Member leaving = signup();
        Member fresh = signup();
        for (Member member : new Member[]{returned, lost, leaving, fresh}) waitForVisit(member);
        call(delete("/users/me"), leaving, null).andExpect(status().isNoContent());
        assertThat(visits(leaving)).isZero();

        jdbc.update("UPDATE users SET created_at = ? WHERE id IN (?, ?)", Timestamp.valueOf(today.minusDays(20).atStartOfDay()), returned.id(), lost.id());
        jdbc.update("INSERT INTO user_visits (user_id, visit_date) VALUES (?, ?)", returned.id(), Date.valueOf(today.minusDays(20)));
        jdbc.update("INSERT INTO user_visits (user_id, visit_date) VALUES (?, ?)", returned.id(), Date.valueOf(today.minusDays(12)));
        jdbc.update("INSERT INTO user_visits (user_id, visit_date) VALUES (?, ?)", lost.id(), Date.valueOf(today.minusDays(18)));

        Member admin = signupAdmin();
        fetch("/admin/insights/usage?days=30", admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.signups").value(4)).andExpect(jsonPath("$.withdrawn").value(1))
                .andExpect(jsonPath("$.dogRegistered").value(2)).andExpect(jsonPath("$.walkCompleted").value(1))
                .andExpect(jsonPath("$.returnEligible").value(2)).andExpect(jsonPath("$.returned").value(1));
        fetch("/admin/insights/usage", returned).andExpect(status().isForbidden());

        // 방문 기록을 시작하기 전에 재방문 기간이 지난 회원은 '안 돌아옴'으로 세지 않는다
        jdbc.update("DELETE FROM user_visits WHERE visit_date < ?", Date.valueOf(today));
        fetch("/admin/insights/usage?days=30", admin).andExpect(jsonPath("$.returnEligible").value(0));
    }

    @Test
    void 같은_오류는_횟수만_늘고_개인정보는_지운다() throws Exception {
        Member user = signup();
        String body = """
                {"errors":[{"message":"boom kim@test.dev at https://api.test/walks?lat=37.5446&lng=127.0559 37.5446123 010-1234-5678",
                "stack":"at useWalkRecorder (index.bundle:12:34)","screen":"Walk","platform":"ios","appVersion":"1.2.0","fatal":true}]}""";
        call(post("/client-errors"), user, body).andExpect(status().isNoContent());
        call(post("/client-errors"), user, body).andExpect(status().isNoContent());
        call(post("/client-errors"), null, body).andExpect(status().isUnauthorized());
        call(post("/client-errors"), user, "{\"errors\":[{\"message\":\"\"}]}").andExpect(status().isBadRequest());

        fetch("/admin/insights/errors", signupAdmin()).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].occurrences").value(2))
                .andExpect(jsonPath("$[0].message").value("boom [email] at https://api.test/walks [number] [number]"))
                .andExpect(jsonPath("$[0].stack").value("at useWalkRecorder (index.bundle:12:34)"));
        fetch("/admin/insights/errors", user).andExpect(status().isForbidden());
    }

    private void waitForVisit(Member member) throws InterruptedException {
        for (int i = 0; i < 50 && visits(member) == 0; i++) Thread.sleep(100);
        assertThat(visits(member)).isOne();
    }

    private int visits(Member member) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM user_visits WHERE user_id = ?", Integer.class, member.id());
    }
}
