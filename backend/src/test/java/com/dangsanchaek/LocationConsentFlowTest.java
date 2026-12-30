package com.dangsanchaek;

import com.dangsanchaek.support.TestImages;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 위치정보 동의: 계정별 상태, 철회하면 경로·사진 핀 삭제 + 저장 차단, 기록 없는 회원(1.0.0)은 그대로 사용. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LocationConsentFlowTest {

    private static final String URL = "/users/me/location-consent";

    @Autowired
    MockMvc mvc;

    @Test
    void 동의는_계정마다_따로_저장된다() throws Exception {
        String a = signup();
        String b = signup();
        call(get(URL), a).andExpect(status().isOk()).andExpect(jsonPath("$.agreed").value(false));
        agree(a).andExpect(status().isOk()).andExpect(jsonPath("$.agreed").value(true))
                .andExpect(jsonPath("$.termsVersion").value("1.0")).andExpect(jsonPath("$.decidedAt").exists());
        call(get(URL), a).andExpect(jsonPath("$.agreed").value(true));
        call(get(URL), b).andExpect(jsonPath("$.agreed").value(false));
        mvc.perform(get(URL)).andExpect(status().isUnauthorized());
    }

    @Test
    void 철회하면_경로와_사진핀이_지워지고_다시_동의해야_저장된다() throws Exception {
        String user = signup();
        agree(user);
        int walkId = startWalk(user);
        mvc.perform(patch("/walks/" + walkId + "/end").header(HttpHeaders.AUTHORIZATION, "Bearer " + user)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"points\":[{\"seq\":0,\"latitude\":37.5,\"longitude\":127.0},{\"seq\":1,\"latitude\":37.501,\"longitude\":127.0}]}"))
                .andExpect(status().isOk());
        int inProgress = startWalk(user);
        String pin = upload(user).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

        call(delete(URL), user).andExpect(status().isNoContent());
        call(get(URL), user).andExpect(jsonPath("$.agreed").value(false));
        call(get("/photo-pins"), user).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get(JsonPath.<String>read(pin, "$.imageUrl"))).andExpect(status().isNotFound());
        // 끝난 산책은 거리·시간만 남고 경로는 없다. 진행 중이던 산책은 지워진다
        call(get("/walks/" + walkId), user).andExpect(status().isOk()).andExpect(jsonPath("$.points", hasSize(0)));
        call(get("/walks/" + inProgress), user).andExpect(status().isNotFound());

        call(post("/walks/start"), user).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("LOCATION_CONSENT_REQUIRED"));
        upload(user).andExpect(status().isForbidden());
        agree(user);
        startWalk(user);
    }

    @Test
    void 동의_기록이_없는_예전_앱은_그대로_산책할_수_있다() throws Exception {
        startWalk(signup());
    }

    private ResultActions agree(String token) throws Exception {
        return mvc.perform(post(URL).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"termsVersion\":\"1.0\"}"));
    }

    private int startWalk(String token) throws Exception {
        return JsonPath.read(call(post("/walks/start"), token).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id");
    }

    private ResultActions upload(String token) throws Exception {
        return call(multipart("/photo-pins").file(new MockMultipartFile("image", "a.jpg", "image/jpeg", TestImages.plain("jpg", 0xAA0000)))
                .param("latitude", "37.5").param("longitude", "127.0"), token);
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token) throws Exception {
        return mvc.perform(req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    private String signup() throws Exception {
        String s = UUID.randomUUID().toString().substring(0, 8);
        return JsonPath.read(mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"l%s@test.dev\",\"password\":\"walk1234\",\"nickname\":\"l%s\"}".formatted(s, s)))
                .andReturn().getResponse().getContentAsString(), "$.accessToken");
    }
}
