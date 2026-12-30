package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 동네 커뮤니티: 현재 위치로 동네 설정 → 내 시(일반구는 시 전체) / 동네 글만 보기·쓰기, 다른 시 글 접근 제한.
 * H2 에는 PostGIS 가 없어 예시 동네(SampleRegionDirectory)를 쓴다. PostGIS 판별은 RegionPostgisTest.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CommunityRegionFlowTest {

    // 예시 동네: 성수동·왕십리동은 같은 성동구, 신안동(동남구)·성정동(서북구)은 같은 천안시, 온양1동은 아산시
    private static final String SEONGSU = "{\"latitude\":37.5446,\"longitude\":127.0447}";
    private static final String WANGSIMNI = "{\"latitude\":37.5612,\"longitude\":127.0371}";
    private static final String SINAN = "{\"latitude\":36.8410,\"longitude\":127.1800}";
    private static final String SEONGJEONG = "{\"latitude\":36.8200,\"longitude\":127.1380}";
    private static final String ONYANG = "{\"latitude\":36.7898,\"longitude\":127.0018}";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void 동네를_설정해야_동네글을_보고_쓸수있다() throws Exception {
        String user = signup();

        call(get("/users/me/region"), user, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.region").doesNotExist());
        call(get("/posts?scope=CITY"), user, null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REGION_REQUIRED"));
        call(get("/posts?scope=CITY"), null, null).andExpect(jsonPath("$.code").value("REGION_REQUIRED"));
        call(post("/posts"), user, "{\"category\":\"FREE\",\"title\":\"t\",\"content\":\"c\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("REGION_REQUIRED"));
        // scope 를 생략해도 동네가 필요하다 (예전 앱도 업데이트 안내를 받는다)
        call(get("/posts"), user, null).andExpect(jsonPath("$.code").value("REGION_REQUIRED"));

        // 좌표 검증
        call(put("/users/me/region"), user, "{\"latitude\":91,\"longitude\":127}").andExpect(status().isBadRequest());
        call(put("/users/me/region"), user, "{\"latitude\":37.5}").andExpect(status().isBadRequest());
        call(put("/users/me/region"), null, SEONGSU).andExpect(status().isUnauthorized());

        call(put("/users/me/region"), user, SEONGSU).andExpect(status().isOk())
                .andExpect(jsonPath("$.region.dong").value("성수동"))
                .andExpect(jsonPath("$.region.sigungu").value("성동구"))
                .andExpect(jsonPath("$.region.city").value("성동구"))
                .andExpect(jsonPath("$.region.sido").value("서울특별시"))
                .andExpect(jsonPath("$.updatedAt").exists());
        call(get("/users/me/region"), user, null).andExpect(jsonPath("$.region.dong").value("성수동"));
        // 다시 설정하면 바뀐다
        call(put("/users/me/region"), user, SINAN).andExpect(jsonPath("$.region.dong").value("신안동"))
                .andExpect(jsonPath("$.region.sigungu").value("천안시 동남구"))
                .andExpect(jsonPath("$.region.city").value("천안시"));
        call(get("/posts?scope=CITY"), user, null).andExpect(status().isOk());
    }

    @Test
    void 내_시_글만_보인다_일반구는_시_전체로_묶인다() throws Exception {
        String sinan = signup();
        String seongjeong = signup();
        String onyang = signup();
        String seongsu = signup();
        call(put("/users/me/region"), sinan, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), seongjeong, SEONGJEONG).andExpect(status().isOk());
        call(put("/users/me/region"), onyang, ONYANG).andExpect(status().isOk());
        call(put("/users/me/region"), seongsu, SEONGSU).andExpect(status().isOk());

        int sinanPost = createPost(sinan, "신안동 산책");
        int seongjeongPost = createPost(seongjeong, "성정동 산책");
        int onyangPost = createPost(onyang, "온양 산책");
        int seongsuPost = createPost(seongsu, "성수 산책");

        // 천안시 동남구(신안동) 회원: 서북구(성정동) 글도 같은 천안시라 보이고, 아산·서울 글은 안 보인다
        call(get("/posts?scope=CITY&size=50"), sinan, null)
                .andExpect(jsonPath(withId(sinanPost), hasSize(1)))
                .andExpect(jsonPath(withId(seongjeongPost), hasSize(1)))
                .andExpect(jsonPath(withId(onyangPost), hasSize(0)))
                .andExpect(jsonPath(withId(seongsuPost), hasSize(0)))
                .andExpect(jsonPath("$.content[?(@.region.city != '천안시')]", hasSize(0)));
        call(get("/posts?scope=CITY&size=50"), onyang, null)
                .andExpect(jsonPath(withId(onyangPost), hasSize(1)))
                .andExpect(jsonPath(withId(sinanPost), hasSize(0)));
        // 동 단위(앱은 아직 안 씀): 같은 천안시라도 다른 동 글은 빠진다
        call(get("/posts?scope=DONG&size=50"), sinan, null)
                .andExpect(jsonPath(withId(sinanPost), hasSize(1)))
                .andExpect(jsonPath(withId(seongjeongPost), hasSize(0)));

        // 글에는 작성할 때의 동네가 붙지만 응답에는 시만 (동·코드는 내려주지 않음)
        call(get("/posts/" + sinanPost), seongjeong, null).andExpect(jsonPath("$.region.city").value("천안시"))
                .andExpect(jsonPath("$.region.dong").doesNotExist())
                .andExpect(jsonPath("$.region.code").doesNotExist());
        call(get("/posts?scope=CITY&size=50"), sinan, null)
                .andExpect(jsonPath("$.content[?(@.region.dong)]", hasSize(0)));
        // 작성자가 나중에 동네를 바꿔도 글의 동네는 그대로
        call(put("/users/me/region"), sinan, ONYANG).andExpect(status().isOk());
        call(get("/posts/" + sinanPost), sinan, null).andExpect(jsonPath("$.region.city").value("천안시"));
        call(get("/posts?scope=CITY&size=50"), sinan, null)
                .andExpect(jsonPath(withId(onyangPost), hasSize(1)))
                .andExpect(jsonPath(withId(sinanPost), hasSize(0)));
    }

    @Test
    void 다른_시의_글도_상세_댓글_좋아요_참여가_되고_비로그인은_불가() throws Exception {
        String author = signup();
        String neighbor = signup();
        String stranger = signup();
        call(put("/users/me/region"), author, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), neighbor, SEONGJEONG).andExpect(status().isOk());
        call(put("/users/me/region"), stranger, SEONGSU).andExpect(status().isOk());
        String meetAt = java.time.LocalDateTime.now().plusDays(1).withNano(0).toString();
        int postId = JsonPath.read(call(post("/posts"), author, """
                {"category":"WALK_MATE","title":"천안 산책","content":"같이 걸어요","meetAt":"%s","maxParticipants":3}"""
                .formatted(meetAt)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        String base = "/posts/" + postId;

        // 같은 천안시 이웃: 모두 가능
        call(get(base), neighbor, null).andExpect(status().isOk());
        call(post(base + "/comments"), neighbor, "{\"content\":\"저도 갈래요\"}").andExpect(status().isCreated());
        call(post(base + "/likes"), neighbor, null).andExpect(status().isOk());
        call(post(base + "/participants"), neighbor, null).andExpect(status().isOk());

        // 서울 회원도 모두 가능
        call(get(base), stranger, null).andExpect(status().isOk());
        call(get(base + "/comments"), stranger, null).andExpect(status().isOk());
        call(get(base + "/participants"), stranger, null).andExpect(status().isOk());
        call(post(base + "/likes"), stranger, null).andExpect(status().isOk());
        call(delete(base + "/likes"), stranger, null).andExpect(status().isOk());
        call(post(base + "/participants"), stranger, null).andExpect(status().isOk());
        call(delete(base + "/participants"), stranger, null).andExpect(status().isOk());
        // 비로그인: 글이 없는 것처럼 404
        call(get(base), null, null).andExpect(status().isNotFound());
        call(get(base + "/comments"), null, null).andExpect(status().isNotFound());

        // 작성자가 서울로 동네를 옮겨도 자기 글은 상세·댓글·답글·참여자·마감 모두 가능, 내가 쓴 글에도 보인다
        call(put("/users/me/region"), author, SEONGSU).andExpect(status().isOk());
        call(get(base), author, null).andExpect(status().isOk()).andExpect(jsonPath("$.mine").value(true));
        String comments = call(get(base + "/comments"), author, null).andExpect(jsonPath("$", hasSize(1)))
                .andReturn().getResponse().getContentAsString();
        int commentId = JsonPath.read(comments, "$[0].id");
        call(post(base + "/comments"), author, "{\"content\":\"좋아요!\",\"parentId\":" + commentId + "}")
                .andExpect(status().isCreated());
        call(get(base + "/participants"), author, null).andExpect(jsonPath("$", hasSize(1)));
        call(patch(base + "/recruit-status"), author, "{\"status\":\"CLOSED\"}").andExpect(status().isOk());
        call(get("/users/me/posts"), author, null).andExpect(jsonPath(withId(postId), hasSize(1)));
        // 서울 목록에는 천안 글이 나오지 않는다
        call(get("/posts?size=50"), author, null).andExpect(jsonPath(withId(postId), hasSize(0)));

        // 이웃이 동네를 옮겨도 글을 보고 참여를 취소할 수 있다
        call(put("/users/me/region"), neighbor, ONYANG).andExpect(status().isOk());
        call(get(base), neighbor, null).andExpect(status().isOk());
        call(delete(base + "/participants"), neighbor, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.participating").value(false));
    }

    @Test
    void 위치정보_동의를_철회하면_동네도_지워진다() throws Exception {
        String user = signup();
        call(post("/users/me/location-consent"), user, "{\"termsVersion\":\"1.0\"}").andExpect(status().isOk());
        call(put("/users/me/region"), user, SEONGSU).andExpect(status().isOk());

        call(delete("/users/me/location-consent"), user, null).andExpect(status().isNoContent());
        call(get("/users/me/region"), user, null).andExpect(jsonPath("$.region").doesNotExist());
        call(put("/users/me/region"), user, SEONGSU).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("LOCATION_CONSENT_REQUIRED"));
    }

    @Test
    void 동네를_목록에서_직접_고를수있다() throws Exception {
        String user = signup();
        call(get("/regions"), user, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("SIDO"))
                .andExpect(jsonPath("$.items[*].name", hasItem("충청남도")));
        call(get("/regions").param("sido", "충청남도"), user, null)
                .andExpect(jsonPath("$.level").value("SIGUNGU"))
                .andExpect(jsonPath("$.items[*].name", hasItem("천안시 서북구")));
        call(get("/regions").param("sido", "충청남도").param("sigungu", "천안시 서북구"), user, null)
                .andExpect(jsonPath("$.level").value("DONG"))
                .andExpect(jsonPath("$.items[0].code").value("9913300001"))
                .andExpect(jsonPath("$.items[0].name").value("성정동"));
        call(get("/regions").param("sigungu", "성동구"), user, null).andExpect(status().isBadRequest());

        // 직접 고른 동네는 위치정보 동의 없이도 설정되고, verified=false
        call(put("/users/me/region"), user, "{\"code\":\"9913300001\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.region.city").value("천안시"))
                .andExpect(jsonPath("$.verified").value(false));
        call(put("/users/me/region"), user, "{\"code\":\"1234567890\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REGION_CODE_INVALID"));
        call(put("/users/me/region"), user, "{\"code\":\"12\"}").andExpect(status().isBadRequest());
        call(put("/users/me/region"), user, "{}").andExpect(status().isBadRequest());

        // 현재 위치로 다시 설정하면 verified=true
        call(put("/users/me/region"), user, SEONGSU).andExpect(jsonPath("$.verified").value(true));
    }

    @Test
    void 좌표로_동네를_찾고_한국_밖이면_400() throws Exception {
        String user = signup();
        call(get("/regions/resolve").param("lat", "36.82").param("lng", "127.138"), user, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("9913300001"))
                .andExpect(jsonPath("$.dong").value("성정동"))
                .andExpect(jsonPath("$.fullName").value("충청남도 천안시 서북구 성정동"));
        call(get("/regions/resolve").param("lat", "35.68").param("lng", "139.69"), user, null)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("REGION_OUT_OF_RANGE"));
        call(put("/users/me/region"), user, "{\"latitude\":35.68,\"longitude\":139.69}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("REGION_OUT_OF_RANGE"));
        call(get("/regions/resolve").param("lat", "abc").param("lng", "127"), user, null).andExpect(status().isBadRequest());
        call(get("/regions/resolve").param("lat", "36.82"), user, null).andExpect(status().isBadRequest());
        call(get("/regions/resolve").param("lat", "36.82").param("lng", "127.138"), null, null)
                .andExpect(status().isUnauthorized());
    }

    @Test
    void 직접_고른_동네는_위치정보_동의를_철회해도_남는다() throws Exception {
        String user = signup();
        call(post("/users/me/location-consent"), user, "{\"termsVersion\":\"1.0\"}").andExpect(status().isOk());
        call(put("/users/me/region"), user, "{\"code\":\"9900100001\"}").andExpect(status().isOk());
        call(delete("/users/me/location-consent"), user, null).andExpect(status().isNoContent());
        call(get("/users/me/region"), user, null).andExpect(jsonPath("$.region.dong").value("성수동"));
    }

    @Test
    void 관리자는_전체_지역_글을_본다() throws Exception {
        String sinan = signup();
        String seongsu = signup();
        call(put("/users/me/region"), sinan, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), seongsu, SEONGSU).andExpect(status().isOk());
        int cheonanPost = createPost(sinan, "천안 글");
        int seongdongPost = createPost(seongsu, "성동 글");

        // 관리자는 동네를 설정하지 않아도 scope=ALL 로 모든 시 글을 본다
        String admin = signupAdmin();
        call(get("/posts").param("scope", "ALL").param("size", "100"), admin, null).andExpect(status().isOk())
                .andExpect(jsonPath(withId(cheonanPost), hasSize(1)))
                .andExpect(jsonPath(withId(seongdongPost), hasSize(1)))
                .andExpect(jsonPath(withId(cheonanPost) + ".region.city").value(hasItem("천안시")));
        call(get("/posts").param("scope", "ALL").param("keyword", "천안 글").param("size", "100"), admin, null)
                .andExpect(jsonPath(withId(seongdongPost), hasSize(0)));
        // 다른 범위는 일반 회원과 같다 (동네가 없으면 REGION_REQUIRED)
        call(get("/posts"), admin, null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REGION_REQUIRED"));

        // 일반 회원은 ALL 을 쓸 수 없다
        call(get("/posts").param("scope", "ALL"), sinan, null).andExpect(status().isForbidden());
        call(get("/posts").param("size", "100"), sinan, null).andExpect(jsonPath(withId(seongdongPost), hasSize(0)));
    }

    @Test
    void 동네_범위_반경_안의_다른_시_글도_보이고_범위를_넓히면_더_보인다() throws Exception {
        String sinan = signup();
        String onyang = signup();
        call(put("/users/me/region"), sinan, SINAN).andExpect(status().isOk());
        call(put("/users/me/region"), onyang, ONYANG).andExpect(status().isOk());
        int onyangPost = JsonPath.read(call(post("/posts"), onyang, """
                {"category":"WALK_MATE","title":"온양 산책","content":"내용","meetAt":"%s","maxParticipants":2}"""
                .formatted(java.time.LocalDateTime.now().plusDays(1).withNano(0))).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");

        // 기본 범위(5km)에서는 아산시(온양)까지 닿지 않는다 (scope 생략 = NEARBY)
        call(get("/users/me/region"), sinan, null).andExpect(jsonPath("$.radiusKm").value(5.0));
        call(get("/posts?size=50"), sinan, null).andExpect(jsonPath(withId(onyangPost), hasSize(0)));
        call(get("/posts/" + onyangPost), sinan, null).andExpect(jsonPath("$.nearby").value(false));

        // 범위 값 검증
        call(patch("/users/me/region/radius"), sinan, "{\"radiusKm\":0.5}").andExpect(status().isBadRequest());
        call(patch("/users/me/region/radius"), sinan, "{\"radiusKm\":30}").andExpect(status().isBadRequest());

        // 범위를 넓히면(18km) 다른 시 글도 보이고, 가까운 글로 본다
        call(patch("/users/me/region/radius"), sinan, "{\"radiusKm\":18}").andExpect(status().isOk())
                .andExpect(jsonPath("$.radiusKm").value(18.0));
        call(get("/posts?size=50"), sinan, null).andExpect(jsonPath(withId(onyangPost), hasSize(1)));
        call(get("/posts/" + onyangPost), sinan, null).andExpect(jsonPath("$.nearby").value(true));
    }

    // ======================== helpers ========================

    private static String withId(int postId) {
        return "$.content[?(@.id == " + postId + ")]";
    }

    private int createPost(String token, String title) throws Exception {
        String res = call(post("/posts"), token, """
                {"category":"FREE","title":"%s","content":"내용"}""".formatted(title))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.id");
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token, String body) throws Exception {
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    /** 가입 후 DB 에서 관리자로 바꾼다 (운영에서 SQL 로 지정하는 것과 같다) */
    private String signupAdmin() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"a%s@test.dev","password":"walk1234","nickname":"a%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        jdbc.update("UPDATE users SET role = 'ADMIN' WHERE email = ?", "a" + suffix + "@test.dev");
        return JsonPath.read(res, "$.accessToken");
    }

    private String signup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"r%s@test.dev","password":"walk1234","nickname":"r%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.accessToken");
    }
}
