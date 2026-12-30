package com.dangsanchaek.insight.service;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.domain.UserSignedInEvent;
import com.dangsanchaek.auth.domain.UserWithdrawnEvent;
import com.dangsanchaek.common.BackgroundTasks;
import com.dangsanchaek.insight.domain.ClientError;
import com.dangsanchaek.insight.domain.UserVisit;
import com.dangsanchaek.insight.dto.InsightDtos.ClientErrorRequest;
import com.dangsanchaek.insight.dto.InsightDtos.ClientErrorResponse;
import com.dangsanchaek.insight.dto.InsightDtos.UsageResponse;
import com.dangsanchaek.insight.repository.ClientErrorRepository;
import com.dangsanchaek.insight.repository.UserVisitRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** 출시 후 개선에 쓰는 최소한의 기록: 앱을 쓴 날짜와 앱 오류. 위치·이메일·글 내용은 남기지 않는다. */
@Service
@RequiredArgsConstructor
public class InsightService {

    private static final int VISIT_KEEP_DAYS = 180;
    private static final int ERROR_KEEP_DAYS = 90;
    /** 하루에 새로 저장하는 오류 종류. 잘못된 클라이언트가 표를 채우지 못하게 한다 */
    private static final int MAX_NEW_ERRORS_PER_DAY = 300;
    private static final int RETURN_FROM_DAY = 7;
    private static final int RETURN_TO_DAY = 13;

    private final UserVisitRepository visitRepository;
    private final ClientErrorRepository errorRepository;
    private final BackgroundTasks backgroundTasks;
    private final TransactionTemplate transaction;

    /** 앱을 열면 토큰을 재발급하므로 앱을 고치지 않아도 예전 버전까지 센다. */
    @TransactionalEventListener
    public void onSignedIn(UserSignedInEvent event) {
        LocalDate today = LocalDate.now();
        backgroundTasks.run("visit", () -> transaction.executeWithoutResult(status -> {
            if (!visitRepository.existsById(new UserVisit.Key(event.userId(), today))) {
                visitRepository.save(new UserVisit(event.userId(), today));
            }
        }));
    }

    @EventListener
    public void onUserWithdrawn(UserWithdrawnEvent event) {
        visitRepository.deleteAllByUserId(event.userId());
    }

    @Transactional(readOnly = true)
    public UsageResponse getUsage(int days) {
        LocalDate today = LocalDate.now();
        LocalDateTime from = today.minusDays(days - 1L).atStartOfDay();
        List<User> signups = visitRepository.findSignedUpSince(from);
        // 이용정지 회원도 실제 이용자이므로 탈퇴(deletedAt)만 뺀다
        List<User> remaining = signups.stream().filter(user -> user.getDeletedAt() == null).toList();
        Set<Long> dogOwners = visitRepository.findDogOwnerIds(from);
        Set<Long> walked = visitRepository.findWalkedUserIds(from);
        LocalDate trackedFrom = visitRepository.findFirstDate();
        Set<UserVisit.Key> visits = visitRepository.findVisitsOfUsersSince(from).stream()
                .map(v -> new UserVisit.Key(v.getUserId(), v.getVisitDate())).collect(Collectors.toCollection(HashSet::new));

        int eligible = 0;
        int returned = 0;
        for (User user : remaining) {
            LocalDate signedUp = user.getCreatedAt().toLocalDate();
            if (trackedFrom == null || signedUp.plusDays(RETURN_FROM_DAY).isBefore(trackedFrom)
                    || !signedUp.plusDays(RETURN_TO_DAY).isBefore(today)) continue;
            eligible++;
            for (int day = RETURN_FROM_DAY; day <= RETURN_TO_DAY; day++) {
                if (visits.contains(new UserVisit.Key(user.getId(), signedUp.plusDays(day)))) {
                    returned++;
                    break;
                }
            }
        }
        return new UsageResponse(days, signups.size(), signups.size() - remaining.size(),
                (int) remaining.stream().filter(user -> dogOwners.contains(user.getId())).count(),
                (int) remaining.stream().filter(user -> walked.contains(user.getId())).count(),
                eligible, returned, trackedFrom);
    }

    @Transactional
    public void reportErrors(List<ClientErrorRequest> errors) {
        LocalDateTime now = LocalDateTime.now();
        long room = MAX_NEW_ERRORS_PER_DAY - errorRepository.countByFirstSeenAtAfter(now.minusDays(1));
        for (ClientErrorRequest e : errors) {
            String message = ErrorSanitizer.clean(e.message(), 300);
            String stack = ErrorSanitizer.clean(e.stack(), 2000);
            String screen = ErrorSanitizer.clean(e.screen(), 50);
            String appVersion = ErrorSanitizer.clean(e.appVersion(), 20);
            String fingerprint = hash(String.join("\n", message, String.valueOf(screen), e.platform(), appVersion));
            ClientError known = errorRepository.findByFingerprint(fingerprint).orElse(null);
            if (known != null) {
                known.seenAgain(now);
            } else if (room-- > 0) {
                errorRepository.save(new ClientError(fingerprint, message, stack, screen, e.platform(), appVersion, e.fatal(), now));
            }
        }
    }

    @Transactional(readOnly = true)
    public List<ClientErrorResponse> getRecentErrors() {
        return errorRepository.findTop50ByOrderByLastSeenAtDesc().stream().map(ClientErrorResponse::from).toList();
    }

    @Scheduled(cron = "0 20 4 * * *")
    @Transactional
    public void purgeOld() {
        visitRepository.deleteAllBefore(LocalDate.now().minusDays(VISIT_KEEP_DAYS));
        errorRepository.deleteAllBefore(LocalDateTime.now().minusDays(ERROR_KEEP_DAYS));
    }

    private static String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
