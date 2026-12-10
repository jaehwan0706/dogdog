package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 사용자 피드백 반영 (#68): 금칙어, 자유게시판 말머리, 친화시설 즐겨찾기 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserFeedbackFlowTest {

    // 테스트 지역(예시 동네)과 테스트 시설 CSV 범위
    private static final String JEJU = "{\"latitude\":33.4996,\"longitude\":126.5312}";
    private static final String NEAR = "swLat=37.49&swLng=126.99&neLat=37.51&neLng=127.01";

    @Autowired
    MockMvc mvc;

    @Test
    void 금칙어가_있는_글_댓글_닉네임은_등록할수없다() throws Exception {
        String user = signupWithRegion();
        call(post("/posts"), user, "{\"category\":\"FREE\",\"title\":\"마약 팝니다\",\"content\":\"연락 주세요\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
        call(post("/posts"), user, "{\"category\":\"FREE\",\"title\":\"구해요\",\"content\":\"조 건 만 남\"}")
                .andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
        // 반려견 용품 이름은 괜찮다
        long postId = createPost(user, "{\"category\":\"FREE\",\"title\":\"마약방석 추천\",\"content\":\"좋아요\"}");

        call(patch("/posts/" + postId), user, "{\"content\":\"씨발\"}")
                .andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
        call(post("/posts/" + postId + "/comments"), user, "{\"content\":\"야동 보러 와\"}")
                .andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
        String comment = call(post("/posts/" + postId + "/comments"), user, "{\"content\":\"저도 써요\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        Integer commentId = JsonPath.read(comment, "$.id");
        call(patch("/comments/" + commentId), user, "{\"content\":\"병신\"}")
                .andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));

        call(patch("/users/me"), user, "{\"nickname\":\"마약왕\"}")
                .andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"f%s@test.dev","password":"walk1234","nickname":"섹스%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CONTENT_NOT_ALLOWED"));
    }

    @Test
    void 자유게시판은_말머리로_나눠_볼수있다() throws Exception {
        String user = signupWithRegion();
        String keyword = UUID.randomUUID().toString().substring(0, 8);
        long daily = createPost(user, "{\"category\":\"FREE\",\"title\":\"%s 일상\",\"content\":\"c\"}".formatted(keyword));
        long question = createPost(user,
                "{\"category\":\"FREE\",\"topic\":\"QUESTION\",\"title\":\"%s 질문\",\"content\":\"c\"}".formatted(keyword));
        long walkMate = createPost(user, """
                {"category":"WALK_MATE","topic":"BRAG","title":"%s 산책","content":"c",
                 "meetAt":"2099-01-01T10:00:00","maxParticipants":3}""".formatted(keyword));

        call(get("/posts/" + daily), user, null).andExpect(jsonPath("$.topic").value("DAILY"));
        // 모집 글은 말머리가 없다
        call(get("/posts/" + walkMate), user, null).andExpect(jsonPath("$.topic").doesNotExist());

        call(get("/posts?category=FREE&topic=QUESTION&keyword=" + keyword), user, null)
                .andExpect(jsonPath("$.content[*].id", contains((int) question)))
                .andExpect(jsonPath("$.content[0].topic").value("QUESTION"));
        call(get("/posts?category=FREE&keyword=" + keyword), user, null)
                .andExpect(jsonPath("$.content", hasSize(2)));
        call(get("/posts?topic=WRONG"), user, null).andExpect(status().isBadRequest());

        // 말머리 바꾸기
        call(patch("/posts/" + daily), user, "{\"topic\":\"BRAG\"}").andExpect(jsonPath("$.topic").value("BRAG"));
        call(get("/posts?topic=BRAG&keyword=" + keyword), user, null)
                .andExpect(jsonPath("$.content[*].id", contains((int) daily)));
    }

    @Test
    void 친화시설을_즐겨찾기할수있다() throws Exception {
        String user = signupWithRegion();
        String found = mvc.perform(get("/facilities?" + NEAR)).andReturn().getResponse().getContentAsString();
        List<Integer> ids = JsonPath.read(found, "$.facilities[*].id");
        int first = ids.get(0);
        int second = ids.get(1);

        call(get("/users/me/favorite-facilities"), null, null).andExpect(status().isUnauthorized());
        call(get("/users/me/favorite-facilities"), user, null).andExpect(jsonPath("$", hasSize(0)));

        call(put("/users/me/favorite-facilities/" + first), user, null).andExpect(status().isNoContent());
        call(put("/users/me/favorite-facilities/" + first), user, null).andExpect(status().isNoContent());
        call(put("/users/me/favorite-facilities/" + second), user, null).andExpect(status().isNoContent());
        call(put("/users/me/favorite-facilities/999999999"), user, null)
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("FACILITY_NOT_FOUND"));

        // 최근에 추가한 것부터, 같은 시설은 한 번만
        call(get("/users/me/favorite-facilities"), user, null)
                .andExpect(jsonPath("$[*].id", contains(second, first)))
                .andExpect(jsonPath("$[0].categoryLabel").exists());
        // 다른 회원 목록에는 없다
        call(get("/users/me/favorite-facilities"), signupWithRegion(), null).andExpect(jsonPath("$", hasSize(0)));

        call(delete("/users/me/favorite-facilities/" + second), user, null).andExpect(status().isNoContent());
        call(delete("/users/me/favorite-facilities/" + second), user, null).andExpect(status().isNoContent());
        call(get("/users/me/favorite-facilities"), user, null).andExpect(jsonPath("$[*].id", contains(first)));

        // 탈퇴해도 오류 없이 지워진다
        call(delete("/users/me"), user, null).andExpect(status().isNoContent());
    }

    private long createPost(String token, String body) throws Exception {
        String res = call(post("/posts"), token, body).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(res, "$.id")).longValue();
    }

    private String signupWithRegion() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"u%s@test.dev","password":"walk1234","nickname":"u%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(res, "$.accessToken");
        call(put("/users/me/region"), token, JEJU).andExpect(status().isOk());
        return token;
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token, String body) throws Exception {
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }
}
