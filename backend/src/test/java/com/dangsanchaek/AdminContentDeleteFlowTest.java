package com.dangsanchaek;

import com.dangsanchaek.support.TestImages;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 관리자가 다른 회원의 게시글·댓글을 지우는 흐름 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminContentDeleteFlowTest extends PostLaunchTestSupport {

    @Test
    void 관리자는_숨긴_글도_사진과_댓글까지_지우고_신고를_닫는다() throws Exception {
        Member writer = neighbor();
        Member reporter = neighbor();
        Member admin = signupAdmin();
        String uploaded = mvc.perform(multipart("/posts/images")
                        .file(new MockMultipartFile("image", "a.jpg", "image/jpeg", TestImages.plain("jpg", 0x334455)))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + writer.accessToken()))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String created = call(post("/posts"), writer, """
                {"category":"FREE","title":"광고","content":"광고 글","imageKeys":["%s"]}"""
                .formatted(JsonPath.<String>read(uploaded, "$.key")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int postId = JsonPath.read(created, "$.id");
        String imageUrl = JsonPath.read(created, "$.imageUrls[0]");
        int commentId = comment(writer, postId);
        report(reporter, "POST", postId);
        report(reporter, "COMMENT", commentId);

        // 관리자만 지울 수 있다
        call(delete("/admin/posts/" + postId), reporter, null).andExpect(status().isForbidden());
        call(delete("/admin/posts/" + postId), writer, null).andExpect(status().isForbidden());
        call(delete("/admin/posts/" + postId), null, null).andExpect(status().isUnauthorized());
        call(delete("/posts/" + postId), admin, null).andExpect(status().isForbidden());

        call(patch("/admin/posts/" + postId + "/visibility"), admin, "{\"hidden\":true}").andExpect(status().isNoContent());
        call(delete("/admin/posts/" + postId), admin, null).andExpect(status().isNoContent());

        fetch("/posts/" + postId, writer).andExpect(status().isNotFound());
        mvc.perform(get(imageUrl)).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from comments where id = ?", Integer.class, commentId)).isZero();
        assertThat(reportStatus("POST", postId)).isEqualTo("ACTION_TAKEN");
        assertThat(reportStatus("COMMENT", commentId)).isEqualTo("ACTION_TAKEN");
        fetch("/admin/reports?status=ACTION_TAKEN", admin).andExpect(status().isOk());
        call(delete("/admin/posts/" + postId), admin, null).andExpect(status().isNotFound());
    }

    @Test
    void 관리자가_댓글을_지우면_댓글_수가_줄고_신고가_닫힌다() throws Exception {
        Member writer = neighbor();
        Member reporter = neighbor();
        Member admin = signupAdmin();
        int postId = id(call(post("/posts"), writer, """
                {"category":"FREE","title":"글","content":"내용"}""").andExpect(status().isCreated()));
        int commentId = comment(writer, postId);
        int other = comment(writer, postId);
        report(reporter, "COMMENT", commentId);

        call(delete("/admin/comments/" + commentId), reporter, null).andExpect(status().isForbidden());
        call(delete("/admin/comments/" + commentId), admin, null).andExpect(status().isNoContent());

        fetch("/posts/" + postId, writer).andExpect(jsonPath("$.commentCount").value(1));
        fetch("/posts/" + postId + "/comments", writer).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(other));
        assertThat(reportStatus("COMMENT", commentId)).isEqualTo("ACTION_TAKEN");
        call(delete("/admin/comments/" + commentId), admin, null).andExpect(status().isNotFound());
        fetch("/posts/" + postId, writer).andExpect(jsonPath("$.commentCount").value(1));
    }

    @Test
    void 관리자는_모든_지역의_글을_숨긴_글까지_본다() throws Exception {
        Member seoul = neighbor();
        Member cheonan = signup();
        call(put("/users/me/region"), cheonan, "{\"latitude\":36.8410,\"longitude\":127.1800}").andExpect(status().isOk());
        Member admin = signupAdmin();
        String word = "전체목록" + System.nanoTime();
        int first = write(seoul, word);
        int second = write(cheonan, word);
        call(patch("/admin/posts/" + first + "/visibility"), admin, "{\"hidden\":true}").andExpect(status().isNoContent());

        call(get("/admin/posts").param("keyword", word), admin, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].id").value(second))
                .andExpect(jsonPath("$.content[1].id").value(first))
                .andExpect(jsonPath("$.content[1].hidden").value(true));
        call(get("/admin/posts?size=1"), admin, null).andExpect(jsonPath("$.content.length()").value(1));
        call(get("/admin/posts"), seoul, null).andExpect(status().isForbidden());
        call(get("/admin/posts"), null, null).andExpect(status().isUnauthorized());
    }

    private int write(Member member, String title) throws Exception {
        return id(call(post("/posts"), member, "{\"category\":\"FREE\",\"title\":\"%s\",\"content\":\"내용\"}".formatted(title))
                .andExpect(status().isCreated()));
    }

    private Member neighbor() throws Exception {
        Member member = signup();
        call(put("/users/me/region"), member, "{\"latitude\":37.5446,\"longitude\":127.0447}").andExpect(status().isOk());
        return member;
    }

    private int comment(Member member, int postId) throws Exception {
        return id(call(post("/posts/" + postId + "/comments"), member, "{\"content\":\"댓글\"}").andExpect(status().isCreated()));
    }

    private void report(Member member, String type, int targetId) throws Exception {
        call(post("/reports"), member, "{\"targetType\":\"%s\",\"targetId\":%d,\"reason\":\"SPAM\"}".formatted(type, targetId))
                .andExpect(status().isCreated());
    }

    private String reportStatus(String type, int targetId) {
        return jdbc.queryForObject("select status from reports where target_type = ? and target_id = ?", String.class, type, targetId);
    }
}
