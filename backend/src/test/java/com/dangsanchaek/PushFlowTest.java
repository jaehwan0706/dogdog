package com.dangsanchaek;

import com.dangsanchaek.push.service.PushSender;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 댓글·답글·참여 신청 푸시: 받을 사람, 끄기, 차단, 로그아웃·탈퇴 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PushFlowTest extends PostLaunchTestSupport {

    private static final int WAIT = 5000;

    @MockitoBean
    PushSender sender;

    @Test
    void 댓글은_글쓴이에게_답글은_댓글쓴이에게_한_번만_알린다() throws Exception {
        Member author = member();
        Member commenter = member();
        String authorToken = register(author, true, true);
        String commenterToken = register(commenter, true, true);
        int postId = createPost(author, "FREE");

        int comment = comment(commenter, postId, null);
        verify(sender, timeout(WAIT)).send(eq(List.of(authorToken)), anyString(), contains("새 댓글"), eq(Map.of("type", "COMMENT", "postId", (long) postId)));

        // 글쓴이가 답글: 댓글쓴이만 받고 자기 자신에게는 보내지 않는다
        comment(author, postId, comment);
        verify(sender, timeout(WAIT)).send(eq(List.of(commenterToken)), anyString(), contains("답글"), any());
        verify(sender, after(300).never()).send(eq(List.of(commenterToken)), anyString(), contains("새 댓글"), any());

        // 자기 댓글에 다른 사람이 단 답글이면 글쓴이여도 답글 알림 하나만
        int own = comment(author, postId, null);
        comment(commenter, postId, own);
        verify(sender, timeout(WAIT)).send(eq(List.of(authorToken)), anyString(), contains("답글"), any());
        verify(sender, after(300).times(1)).send(eq(List.of(authorToken)), anyString(), contains("새 댓글"), any());
    }

    @Test
    void 참여_신청을_알리고_종류별로_끌_수_있다() throws Exception {
        Member author = member();
        Member applicant = member();
        String token = register(author, false, true);
        int postId = createPost(author, "WALK_MATE");

        comment(applicant, postId, null);
        call(post("/posts/" + postId + "/participants"), applicant, null);
        verify(sender, timeout(WAIT)).send(eq(List.of(token)), anyString(), contains("참여 신청"), any());
        verify(sender, never()).send(any(), anyString(), contains("새 댓글"), any());

        // 둘 다 끄면 토큰을 지운다
        setPush(author, token, false, false);
        assertThat(tokens(author)).isZero();
    }

    @Test
    void 차단한_사람의_댓글은_알리지_않는다() throws Exception {
        Member author = member();
        Member blocked = member();
        register(author, true, true);
        int postId = createPost(author, "FREE");
        call(post("/users/" + blocked.id() + "/block"), author, null).andExpect(status().is2xxSuccessful());
        comment(blocked, postId, null);
        verify(sender, after(700).never()).send(any(), anyString(), anyString(), any());
    }

    @Test
    void 로그아웃_탈퇴_계정_전환_앱_삭제면_토큰을_지운다() throws Exception {
        Member first = member();
        Member second = member();
        String token = register(first, true, true);

        // 같은 기기에서 다른 계정으로 로그인하면 새 계정의 기기가 된다. 이전 계정의 로그아웃은 새 등록을 지우지 못한다
        setPush(second, token, true, true);
        assertThat(tokens(first)).isZero();
        logout(first, token);
        assertThat(tokens(second)).isOne();
        logout(second, token);
        assertThat(tokens(second)).isZero();

        Member leaving = member();
        register(leaving, true, true);
        call(delete("/users/me"), leaving, null).andExpect(status().isNoContent());
        assertThat(tokens(leaving)).isZero();

        // 앱을 지운 기기는 Expo 가 알려주면 정리한다
        Member author = member();
        String gone = register(author, true, true);
        when(sender.send(eq(List.of(gone)), anyString(), anyString(), any())).thenReturn(Set.of(gone));
        comment(member(), createPost(author, "FREE"), null);
        for (int i = 0; i < 50 && tokens(author) > 0; i++) Thread.sleep(100);
        assertThat(tokens(author)).isZero();
    }

    @Test
    void 토큰_형식을_확인한다() throws Exception {
        Member user = member();
        call(put("/users/me/push-token"), user, "{\"token\":\"https://evil.test\",\"comments\":true,\"recruits\":true}")
                .andExpect(status().isBadRequest());
        call(put("/users/me/push-token"), null, "{\"token\":\"ExponentPushToken[a]\",\"comments\":true,\"recruits\":true}")
                .andExpect(status().isUnauthorized());
    }

    // ======================== helpers ========================

    private Member member() throws Exception {
        Member member = signup();
        call(put("/users/me/region"), member, "{\"latitude\":37.5446,\"longitude\":127.0559}").andExpect(status().isOk());
        return member;
    }

    private String register(Member member, boolean comments, boolean recruits) throws Exception {
        String token = "ExponentPushToken[" + UUID.randomUUID() + "]";
        setPush(member, token, comments, recruits);
        return token;
    }

    private void setPush(Member member, String token, boolean comments, boolean recruits) throws Exception {
        call(put("/users/me/push-token"), member,
                "{\"token\":\"%s\",\"comments\":%s,\"recruits\":%s}".formatted(token, comments, recruits))
                .andExpect(status().isNoContent());
    }

    private void logout(Member member, String token) throws Exception {
        call(post("/auth/logout"), null, "{\"refreshToken\":\"%s\",\"pushToken\":\"%s\"}".formatted(member.refreshToken(), token))
                .andExpect(status().isNoContent());
    }

    private int tokens(Member member) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM push_tokens WHERE user_id = ?", Integer.class, member.id());
    }

    private int createPost(Member author, String category) throws Exception {
        String recruit = category.equals("FREE") ? "" : ",\"meetAt\":\"2099-01-01T10:00:00\",\"maxParticipants\":3";
        return id(call(post("/posts"), author, "{\"category\":\"%s\",\"title\":\"글\",\"content\":\"내용\"%s}".formatted(category, recruit))
                .andExpect(status().isCreated()));
    }

    private int comment(Member author, int postId, Integer parentId) throws Exception {
        return id(call(post("/posts/" + postId + "/comments"), author, "{\"content\":\"좋아요\",\"parentId\":%s}".formatted(parentId))
                .andExpect(status().isCreated()));
    }
}
