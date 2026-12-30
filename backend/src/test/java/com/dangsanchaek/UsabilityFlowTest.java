package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UsabilityFlowTest extends PostLaunchTestSupport {

    private static final String SEONGSU = "{\"latitude\":37.5446,\"longitude\":127.0559}";
    private static final String SINAN = "{\"latitude\":36.8190,\"longitude\":127.1560}";

    @Test
    void 전국_목록에는_전국_공개로_쓴_자유게시판_글만_나온다() throws Exception {
        Member author = signup();
        Member far = signup();
        call(put("/users/me/region"), author, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), far, SEONGSU).andExpect(status().isOk());
        int free = id(call(post("/posts"), author, "{\"category\":\"FREE\",\"nationwide\":true,\"title\":\"먼 동네 글\",\"content\":\"안녕하세요\"}")
                .andExpect(status().isCreated()));
        // 공개 범위를 모르는 예전 앱의 글은 동네에만
        int local = id(call(post("/posts"), author, "{\"category\":\"FREE\",\"title\":\"우리 동네 글\",\"content\":\"안녕하세요\"}")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.nationwide").value(false)));
        int mate = id(call(post("/posts"), author, """
                {"category":"WALK_MATE","nationwide":true,"title":"모집","content":"같이 걸어요","meetAt":"%s","maxParticipants":2}"""
                .formatted(at(1))).andExpect(status().isCreated()));

        fetch("/posts?size=50", far).andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(0)));
        fetch("/posts?scope=COUNTRY&size=50", far).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(1)))
                .andExpect(jsonPath("$.content[?(@.category != 'FREE')]", hasSize(0)));
        fetch("/posts/" + free, far).andExpect(status().isOk());
        fetch("/posts/" + mate, far).andExpect(status().isNotFound());
        fetch("/posts?scope=COUNTRY&size=50", far).andExpect(jsonPath("$.content[?(@.id == " + local + ")]", hasSize(0)));
        fetch("/posts/" + local, far).andExpect(status().isNotFound());
        // 전국 공개 글도 동네 목록에 함께 나온다
        fetch("/posts?size=50", author).andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(1)));
        // 동네를 정하지 않은 회원도 전국 글은 볼 수 있다
        fetch("/posts?scope=COUNTRY&size=50", signup()).andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(1)));

        // 작성자가 범위를 바꾸면 바로 반영된다
        call(patch("/posts/" + local), author, "{\"nationwide\":true}").andExpect(jsonPath("$.nationwide").value(true));
        fetch("/posts/" + local, far).andExpect(status().isOk());
        call(patch("/posts/" + local), author, "{\"title\":\"제목만\"}").andExpect(jsonPath("$.nationwide").value(true));
        call(patch("/posts/" + local), author, "{\"nationwide\":false}").andExpect(status().isOk());
        fetch("/posts/" + local, far).andExpect(status().isNotFound());
        fetch("/posts?scope=COUNTRY&category=WALK_MATE", far).andExpect(status().isBadRequest());
        fetch("/posts?scope=COUNTRY", null).andExpect(status().isBadRequest());
        fetch("/posts/" + free, null).andExpect(status().isNotFound());
    }

    @Test
    void 케어_품앗이는_돌봄_시간과_맡길_반려견을_적는다() throws Exception {
        Member author = signup();
        Member other = signup();
        for (Member m : new Member[]{author, other}) call(put("/users/me/region"), m, SEONGSU).andExpect(status().isOk());
        int dog = createDog(author, "콩이");
        int othersDog = createDog(other, "보리");

        call(post("/posts"), author, care(at(3), at(2), dog)).andExpect(status().isBadRequest());
        call(post("/posts"), author, care(at(2), at(3), othersDog)).andExpect(status().isNotFound());
        int postId = id(call(post("/posts"), author, care(at(2), at(3), dog)).andExpect(status().isCreated()));

        fetch("/posts/" + postId, other).andExpect(jsonPath("$.recruit.careDog.name").value("콩이"))
                .andExpect(jsonPath("$.recruit.careEndAt").exists());
        call(patch("/posts/" + postId), author, "{\"meetAt\":\"%s\"}".formatted(at(5))).andExpect(status().isBadRequest());
        call(patch("/posts/" + postId), author, "{\"meetAt\":\"%s\",\"careEndAt\":\"%s\"}".formatted(at(5), at(6)))
                .andExpect(status().isOk());
        call(patch("/posts/" + postId), author, "{\"careDogId\":" + othersDog + "}").andExpect(status().isNotFound());

        // 반려견을 지워도 글은 남는다
        call(delete("/dogs/" + dog), author, null).andExpect(status().isNoContent());
        fetch("/posts/" + postId, other).andExpect(status().isOk()).andExpect(jsonPath("$.recruit.careDog").value(nullValue()));

        // 새 항목을 모르는 예전 앱
        call(post("/posts"), author, """
                {"category":"CARE_SHARE","title":"t","content":"c","meetAt":"%s","maxParticipants":1,"liabilityAgreed":true}"""
                .formatted(at(2))).andExpect(status().isCreated());
    }

    @Test
    void 지도에서_공원을_볼_수_있다() throws Exception {
        String res = fetch("/facilities/parks?swLat=37.49&swLng=126.99&neLat=37.51&neLng=127.01", null).andExpect(status().isOk())
                .andExpect(jsonPath("$.parks[?(@.name == '강변수변공원')]", hasSize(1)))
                .andExpect(jsonPath("$.truncated").value(false)).andReturn().getResponse().getContentAsString();
        int parkId = JsonPath.read(res, "$.parks[0].id");
        fetch("/facilities/parks/" + parkId, null).andExpect(status().isOk()).andExpect(jsonPath("$.parkType").exists());
        fetch("/facilities/parks/999999999", null).andExpect(status().isNotFound());
        fetch("/facilities/parks?swLat=33&swLng=126&neLat=38&neLng=129", null).andExpect(status().isBadRequest());
    }

    @Test
    void 바로_끝낸_산책은_첫_산책으로_세지_않는다() throws Exception {
        Member admin = signupAdmin();
        Member member = signup();
        int before = walkCompleted(admin);
        int walkId = id(call(post("/walks/start"), member, null).andExpect(status().isCreated()));
        call(patch("/walks/" + walkId + "/end"), member, null).andExpect(status().isOk());
        assertThat(walkCompleted(admin)).isEqualTo(before);
        jdbc.update("UPDATE walks SET distance_meters = 50 WHERE id = ?", walkId);
        assertThat(walkCompleted(admin)).isEqualTo(before + 1);
    }

    private int walkCompleted(Member admin) throws Exception {
        return JsonPath.read(fetch("/admin/insights/usage?days=30", admin).andReturn().getResponse().getContentAsString(), "$.walkCompleted");
    }

    private static String at(int days) {
        return LocalDateTime.now().plusDays(days).withNano(0).withSecond(0).toString() + ":00";
    }

    private static String care(String start, String end, int dogId) {
        return """
                {"category":"CARE_SHARE","title":"부탁해요","content":"하루만요","meetAt":"%s","careEndAt":"%s","careDogId":%d,
                 "maxParticipants":1,"liabilityAgreed":true}""".formatted(start, end, dogId);
    }
}
