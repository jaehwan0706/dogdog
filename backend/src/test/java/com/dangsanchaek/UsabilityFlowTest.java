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
    void 전체_목록에는_모든_지역의_글이_나오고_장소는_가까운_회원과_참여자만_본다() throws Exception {
        Member author = signup();
        Member near = signup();
        Member far = signup();
        call(put("/users/me/region"), author, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), near, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), far, SEONGSU).andExpect(status().isOk());
        int free = id(call(post("/posts"), author, "{\"category\":\"FREE\",\"title\":\"먼 동네 글\",\"content\":\"안녕하세요\"}")
                .andExpect(status().isCreated()));
        int mate = id(call(post("/posts"), author, """
                {"category":"WALK_MATE","title":"모집","content":"같이 걸어요","meetAt":"%s","maxParticipants":2,
                 "placeName":"천안역 1번 출구","latitude":36.81,"longitude":127.14}"""
                .formatted(at(1))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.nearby").value(true)).andExpect(jsonPath("$.recruit.placeName").value("천안역 1번 출구")));
        String inList = "$.content[?(@.id == " + mate + ")]";

        // 내 지역 목록에는 먼 글이 없고, 전체 목록에는 자유·모집 글이 모두 나온다
        fetch("/posts?size=100", far).andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(0)))
                .andExpect(jsonPath(inList, hasSize(0)));
        fetch("/posts?scope=COUNTRY&size=100", far).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id == " + free + ")]", hasSize(1)))
                .andExpect(jsonPath(inList + ".nearby").value(false))
                .andExpect(jsonPath(inList + ".recruit.placeHidden").value(true))
                .andExpect(jsonPath("$.content[?(@.recruit.placeName == '천안역 1번 출구' && @.id == " + mate + ")]", hasSize(0)));
        fetch("/posts?scope=COUNTRY&category=WALK_MATE&size=100", far).andExpect(jsonPath(inList, hasSize(1)));
        fetch("/posts/" + free, far).andExpect(status().isOk());

        // 다른 지역 회원과 동네를 정하지 않은 회원에게는 장소 이름과 좌표를 모두 가린다
        for (Member viewer : java.util.List.of(far, signup())) {
            fetch("/posts/" + mate, viewer).andExpect(status().isOk())
                    .andExpect(jsonPath("$.nearby").value(false))
                    .andExpect(jsonPath("$.recruit.placeHidden").value(true))
                    .andExpect(jsonPath("$.recruit.placeName").value(org.hamcrest.Matchers.nullValue()))
                    .andExpect(jsonPath("$.recruit.latitude").value(org.hamcrest.Matchers.nullValue()))
                    .andExpect(jsonPath("$.recruit.longitude").value(org.hamcrest.Matchers.nullValue()));
        }
        fetch("/posts/" + mate, near).andExpect(jsonPath("$.nearby").value(true))
                .andExpect(jsonPath("$.recruit.placeHidden").value(false))
                .andExpect(jsonPath("$.recruit.placeName").value("천안역 1번 출구"));

        // 참여를 신청하면 보이고, 취소하면 다시 가려진다
        call(post("/posts/" + mate + "/participants"), far, null).andExpect(status().isOk());
        fetch("/posts/" + mate, far).andExpect(jsonPath("$.recruit.placeName").value("천안역 1번 출구"));
        fetch("/posts?scope=COUNTRY&size=100", far).andExpect(jsonPath(inList + ".recruit.placeName").value("천안역 1번 출구"));
        call(delete("/posts/" + mate + "/participants"), far, null).andExpect(status().isOk());
        fetch("/posts/" + mate, far).andExpect(jsonPath("$.recruit.placeHidden").value(true));

        // 작성자는 동네를 옮겨도 자기 글의 장소를 본다
        call(put("/users/me/region"), author, SEONGSU).andExpect(status().isOk());
        fetch("/posts/" + mate, author).andExpect(jsonPath("$.nearby").value(false))
                .andExpect(jsonPath("$.recruit.placeName").value("천안역 1번 출구"));

        // 비로그인은 목록도 상세도 볼 수 없다
        fetch("/posts?scope=COUNTRY", null).andExpect(status().isBadRequest());
        fetch("/posts/" + free, null).andExpect(status().isNotFound());
    }

    @Test
    void 공원도_즐겨찾기할_수_있고_친화시설_즐겨찾기와_섞이지_않는다() throws Exception {
        Member user = signup();
        String res = fetch("/facilities/parks?swLat=37.4&swLng=126.9&neLat=37.6&neLng=127.1", null)
                .andReturn().getResponse().getContentAsString();
        int first = JsonPath.read(res, "$.parks[0].id");
        int second = JsonPath.read(res, "$.parks[1].id");

        fetch("/users/me/favorite-parks", null).andExpect(status().isUnauthorized());
        for (int parkId : new int[]{first, first, second}) {
            call(put("/users/me/favorite-parks/" + parkId), user, null).andExpect(status().isNoContent());
        }
        call(put("/users/me/favorite-parks/999999999"), user, null).andExpect(status().isNotFound());
        // 같은 공원은 한 번만, 최근에 추가한 것부터
        fetch("/users/me/favorite-parks", user).andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value(second)).andExpect(jsonPath("$[1].id").value(first))
                .andExpect(jsonPath("$[0].parkType").exists()).andExpect(jsonPath("$[0].latitude").exists());
        // 예전 앱이 읽는 시설 목록과 다른 회원 목록에는 나오지 않는다
        fetch("/users/me/favorite-facilities", user).andExpect(jsonPath("$", hasSize(0)));
        fetch("/users/me/favorite-parks", signup()).andExpect(jsonPath("$", hasSize(0)));

        call(delete("/users/me/favorite-parks/" + second), user, null).andExpect(status().isNoContent());
        call(delete("/users/me/favorite-parks/" + second), user, null).andExpect(status().isNoContent());
        fetch("/users/me/favorite-parks", user).andExpect(jsonPath("$", hasSize(1)));

        call(delete("/users/me"), user, null).andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(0,
                jdbc.queryForObject("SELECT COUNT(*) FROM park_favorites WHERE user_id = ?", Integer.class, user.id()));
    }

    @Test
    void 약속_시간이_지난_모집_글은_저절로_마감된다() throws Exception {
        Member author = signup();
        Member guest = signup();
        call(put("/users/me/region"), author, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), guest, SINAN).andExpect(status().isOk());
        int mate = id(call(post("/posts"), author, """
                {"category":"WALK_MATE","title":"모집","content":"같이 걸어요","meetAt":"%s","maxParticipants":3}"""
                .formatted(at(1))).andExpect(status().isCreated()).andExpect(jsonPath("$.recruit.status").value("OPEN")));
        String inList = "$.content[?(@.id == " + mate + ")]";
        fetch("/posts?size=100&recruitStatus=OPEN", guest).andExpect(jsonPath(inList, hasSize(1)));
        fetch("/posts?size=100&recruitStatus=CLOSED", guest).andExpect(jsonPath(inList, hasSize(0)));

        jdbc.update("UPDATE posts SET meet_at = ? WHERE id = ?",
                java.sql.Timestamp.valueOf(java.time.LocalDateTime.now().minusMinutes(5)), mate);
        fetch("/posts/" + mate, guest).andExpect(jsonPath("$.recruit.status").value("CLOSED"));
        fetch("/posts?size=100", guest).andExpect(jsonPath(inList + ".recruit.status").value("CLOSED"));
        fetch("/posts?size=100&recruitStatus=OPEN", guest).andExpect(jsonPath(inList, hasSize(0)));
        fetch("/posts?size=100&recruitStatus=CLOSED", guest).andExpect(jsonPath(inList, hasSize(1)));
        call(post("/posts/" + mate + "/participants"), guest, null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RECRUIT_CLOSED"));

        // 약속 시간을 뒤로 고치면 다시 참여할 수 있다
        call(patch("/posts/" + mate), author, "{\"meetAt\":\"%s\"}".formatted(at(2)))
                .andExpect(jsonPath("$.recruit.status").value("OPEN"));
        call(post("/posts/" + mate + "/participants"), guest, null).andExpect(status().isOk());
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
