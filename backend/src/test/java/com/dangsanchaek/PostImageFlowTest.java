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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 게시글 사진: 업로드(POST /posts/images) → key 로 글에 첨부 → 서명 URL 로 조회 → 수정·삭제 시 파일 정리.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PostImageFlowTest {

    private static final String SEONGSU = "{\"latitude\":37.5446,\"longitude\":127.0447}";
    private static final byte[] JPEG = TestImages.plain("jpg", 0x00AA00);

    @Autowired
    MockMvc mvc;

    @Test
    void 게시글_사진_업로드_첨부_수정_삭제() throws Exception {
        String author = signup();
        String other = signup();
        // 글을 쓰고 보려면 같은 동네가 필요하다 (테스트는 예시 동네: 성수동)
        call(put("/users/me/region"), author, SEONGSU).andExpect(status().isOk());
        call(put("/users/me/region"), other, SEONGSU).andExpect(status().isOk());

        // 업로드: 로그인 필요, 이미지 파일만
        upload(null, image("image/jpeg")).andExpect(status().isUnauthorized());
        upload(author, image("application/pdf")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_IMAGE_TYPE"));
        String key1 = uploadKey(author);
        String key2 = uploadKey(author);

        // 등록: 사진 순서대로, 목록 썸네일은 첫 사진
        String created = call(post("/posts"), author, """
                {"category":"FREE","title":"사진 글","content":"사진 두 장","imageKeys":["%s","%s"]}"""
                .formatted(key1, key2))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageKeys[0]").value(key1))
                .andExpect(jsonPath("$.imageKeys[1]").value(key2))
                .andExpect(jsonPath("$.imageUrls[0]").value(startsWith("/files/" + key1 + "?")))
                .andReturn().getResponse().getContentAsString();
        int postId = JsonPath.read(created, "$.id");
        String url1 = JsonPath.read(created, "$.imageUrls[0]");
        String url2 = JsonPath.read(created, "$.imageUrls[1]");
        mvc.perform(get(url1)).andExpect(status().isOk()).andExpect(content().bytes(JPEG));
        call(get("/posts?size=50"), other, null)
                .andExpect(jsonPath("$.content[?(@.id == " + postId + ")].thumbnailUrl").value(
                        org.hamcrest.Matchers.contains(startsWith("/files/" + key1 + "?"))));

        // 형식이 틀린 key, 다른 글에 이미 붙은 사진, 중복 → 거부
        call(post("/posts"), other, """
                {"category":"FREE","title":"t","content":"c","imageKeys":["photo-pins/%s.jpg"]}"""
                .formatted(UUID.randomUUID())).andExpect(jsonPath("$.code").value("INVALID_POST_IMAGE"));
        call(post("/posts"), other, """
                {"category":"FREE","title":"t","content":"c","imageKeys":["%s"]}""".formatted(key1))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_POST_IMAGE"));
        String otherKey = uploadKey(other);
        call(post("/posts"), other, """
                {"category":"FREE","title":"t","content":"c","imageKeys":["%s","%s"]}""".formatted(otherKey, otherKey))
                .andExpect(jsonPath("$.code").value("INVALID_POST_IMAGE"));
        // 11장 → 검증 오류
        String eleven = String.join(",", java.util.Collections.nCopies(11, "\"" + otherKey + "\""));
        call(post("/posts"), other, "{\"category\":\"FREE\",\"title\":\"t\",\"content\":\"c\",\"imageKeys\":[" + eleven + "]}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_INPUT"));

        // 수정: 기존 사진 key 는 그대로 두고 새 사진 추가·순서 변경, 뺀 사진 파일은 지워진다
        String key3 = uploadKey(author);
        call(patch("/posts/" + postId), author, """
                {"imageKeys":["%s","%s"]}""".formatted(key3, key2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imageKeys", hasSize(2)))
                .andExpect(jsonPath("$.imageKeys[0]").value(key3))
                .andExpect(jsonPath("$.imageKeys[1]").value(key2));
        mvc.perform(get(url1)).andExpect(status().isNotFound());
        mvc.perform(get(url2)).andExpect(status().isOk());
        // 사진을 보내지 않은 수정은 사진을 건드리지 않는다
        call(patch("/posts/" + postId), author, "{\"title\":\"제목만\"}").andExpect(jsonPath("$.imageKeys", hasSize(2)));

        // 삭제하면 사진 파일도 지워진다
        String detail = call(get("/posts/" + postId), author, null).andReturn().getResponse().getContentAsString();
        List<String> urls = JsonPath.read(detail, "$.imageUrls");
        call(delete("/posts/" + postId), author, null).andExpect(status().isNoContent());
        for (String url : urls) mvc.perform(get(url)).andExpect(status().isNotFound());
    }

    // ======================== helpers ========================

    private String uploadKey(String token) throws Exception {
        String res = upload(token, image("image/jpeg")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.key").value(startsWith("post-images/")))
                .andExpect(jsonPath("$.url").value(startsWith("/files/post-images/")))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.key");
    }

    private ResultActions upload(String token, MockMultipartFile image) throws Exception {
        var req = multipart("/posts/images").file(image);
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions call(AbstractMockHttpServletRequestBuilder<?> req, String token, String body) throws Exception {
        if (token != null) req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(req);
    }

    private static MockMultipartFile image(String contentType) {
        return new MockMultipartFile("image", "photo", contentType, JPEG);
    }

    private String signup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String res = mvc.perform(post("/auth/signup").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email":"i%s@test.dev","password":"walk1234","nickname":"i%s"}""".formatted(suffix, suffix)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(res, "$.accessToken");
    }
}
