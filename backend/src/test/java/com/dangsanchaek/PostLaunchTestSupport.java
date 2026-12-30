package com.dangsanchaek;

import com.jayway.jsonpath.JsonPath;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 건강 기록·푸시·이용 현황 테스트가 함께 쓰는 가입·호출 도우미 */
abstract class PostLaunchTestSupport {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    record Member(int id, String accessToken, String refreshToken) {
    }

    Member signup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"p%s@test.dev","password":"walk1234","nickname":"p%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Member(JsonPath.read(res, "$.user.id"), JsonPath.read(res, "$.accessToken"), JsonPath.read(res, "$.refreshToken"));
    }

    /** DB 에서 관리자로 바꾼 뒤 다시 로그인한 것처럼 토큰을 새로 받는다 */
    Member signupAdmin() throws Exception {
        Member member = signup();
        jdbc.update("UPDATE users SET role = 'ADMIN' WHERE id = ?", member.id());
        String res = mvc.perform(post("/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"%s\"}".formatted(member.refreshToken())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return new Member(member.id(), JsonPath.read(res, "$.accessToken"), JsonPath.read(res, "$.refreshToken"));
    }

    int createDog(Member member, String name) throws Exception {
        return id(call(post("/dogs"), member, "{\"name\":\"%s\"}".formatted(name)).andExpect(status().isCreated()));
    }

    ResultActions call(MockHttpServletRequestBuilder req, Member member, String body) throws Exception {
        if (member != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + member.accessToken());
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    ResultActions fetch(String path, Member member) throws Exception {
        return call(get(path), member, null);
    }

    static int id(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    }
}
