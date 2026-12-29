package com.dangsanchaek.push.service;

import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.BackgroundTasks;
import com.dangsanchaek.community.repository.PostRepository;
import com.dangsanchaek.community.service.PostAccessPolicy;
import com.dangsanchaek.moderation.repository.UserBlockRepository;
import com.dangsanchaek.community.domain.PostActivityEvent;
import com.dangsanchaek.push.domain.PushToken;
import com.dangsanchaek.push.dto.PushDtos.PushTokenRequest;
import com.dangsanchaek.push.repository.PushTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PushService {

    private static final int MAX_DEVICES_PER_USER = 10;

    private final PushTokenRepository repository;
    private final PushSender sender;
    private final UserReader userReader;
    private final UserBlockRepository userBlockRepository;
    private final PostRepository postRepository;
    private final PostAccessPolicy accessPolicy;
    private final BackgroundTasks backgroundTasks;
    private final TransactionTemplate transaction;

    /** 이 기기의 알림 설정을 저장한다. 둘 다 끄면 토큰을 지운다. */
    @Transactional
    public void register(Long userId, PushTokenRequest request) {
        userReader.getActiveUser(userId);
        if (!request.comments() && !request.recruits()) {
            repository.deleteByTokenAndUserId(request.token(), userId);
            return;
        }
        PushToken token = repository.findByToken(request.token()).orElseGet(() -> new PushToken(request.token()));
        token.assign(userId, request.comments(), request.recruits());
        repository.saveAndFlush(token);
        List<PushToken> devices = repository.findAllByUserIdOrderByUpdatedAtDesc(userId);
        if (devices.size() > MAX_DEVICES_PER_USER) {
            repository.deleteAll(devices.subList(MAX_DEVICES_PER_USER, devices.size()));
        }
    }

    /** 로그아웃한 기기에는 더 보내지 않는다. */
    @Transactional
    public void remove(Long userId, String token) {
        repository.deleteByTokenAndUserId(token, userId);
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        repository.deleteAllByUserId(event.userId());
    }

    /** 댓글·신청 저장이 확정된 뒤에, 응답을 늦추지 않도록 요청 밖에서 보낸다. */
    @TransactionalEventListener
    public void onPostActivity(PostActivityEvent event) {
        backgroundTasks.run("push", () -> {
            List<String> tokens = transaction.execute(status -> findTokens(event));
            if (tokens == null || tokens.isEmpty()) return;
            Set<String> expired = sender.send(tokens, "댕산책", body(event.type()),
                    Map.of("type", event.type().name(), "postId", event.postId()));
            if (!expired.isEmpty()) repository.deleteAllByTokens(expired);
        });
    }

    /** 내가 차단한 사람의 반응과, 눌러도 열 수 없는 글(동네를 옮긴 경우 등)은 알리지 않는다. */
    private List<String> findTokens(PostActivityEvent event) {
        if (event.recipientId().equals(event.actorId())) return List.of();
        List<PushToken> devices = repository.findAllByUserIdOrderByUpdatedAtDesc(event.recipientId()).stream()
                .filter(t -> event.type() == PostActivityEvent.Type.JOIN ? t.isRecruits() : t.isComments())
                .toList();
        if (devices.isEmpty()
                || userBlockRepository.existsByBlockerIdAndBlockedId(event.recipientId(), event.actorId())
                || postRepository.findById(event.postId())
                        .filter(post -> accessPolicy.canAccess(event.recipientId(), post)).isEmpty()) {
            return List.of();
        }
        return devices.stream().map(PushToken::getToken).toList();
    }

    /** 잠금 화면에 보이고 외부 서비스를 거치므로 닉네임·글 내용은 넣지 않는다. */
    private static String body(PostActivityEvent.Type type) {
        return switch (type) {
            case COMMENT -> "내 글에 새 댓글이 달렸어요.";
            case REPLY -> "내 댓글에 답글이 달렸어요.";
            case JOIN -> "내 모집 글에 참여 신청이 왔어요.";
        };
    }
}
