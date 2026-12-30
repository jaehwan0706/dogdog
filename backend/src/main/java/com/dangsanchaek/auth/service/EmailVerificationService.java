package com.dangsanchaek.auth.service;

import com.dangsanchaek.auth.domain.EmailVerification;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.dto.AuthDtos.SendEmailCodeResponse;
import com.dangsanchaek.auth.dto.AuthDtos.VerifyEmailCodeResponse;
import com.dangsanchaek.auth.repository.EmailVerificationRepository;
import com.dangsanchaek.auth.repository.UserRepository;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.JwtProperties;
import com.dangsanchaek.infra.mail.EmailSender;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

/**
 * 이메일 가입 전 인증: 코드 발송 → 코드 확인 → 가입에 쓰는 1회용 토큰.
 * 비밀번호 찾기도 같은 코드를 쓰되, 이메일 해시의 용도를 나눠 가입용 코드와 서로 쓸 수 없게 한다.
 * 이미 가입된 이메일이면 메일을 보내지 않지만 응답과 제한은 똑같이 적용해 가입 여부가 드러나지 않게 한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailVerificationService {

    static final Duration CODE_TTL = Duration.ofMinutes(5);
    static final Duration RESEND_INTERVAL = Duration.ofSeconds(60);
    static final Duration TOKEN_TTL = Duration.ofMinutes(30);
    static final int MAX_SENDS_PER_DAY = 10;
    // 저장된 이메일 해시와 이어지도록 가입용은 예전 이름(email)을 그대로 쓴다
    private static final String SIGNUP = "email";
    private static final String PASSWORD_RESET = "password-reset";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailVerificationRepository repository;
    private final UserRepository userRepository;
    private final EmailSender emailSender;
    private final JwtProperties jwtProperties;
    private final TransactionTemplate transaction;

    /** 메일 서버를 기다리는 동안 DB 연결을 잡고 있지 않도록 저장과 발송을 나눈다. */
    public SendEmailCodeResponse sendCode(String rawEmail) {
        String email = AuthService.normalizeEmail(rawEmail);
        return send(email, SIGNUP, "[댕산책] 이메일 인증코드", !userRepository.existsByEmail(email));
    }

    public boolean canSendMail() {
        return emailSender.configured();
    }

    /** 비밀번호 찾기 코드. 이메일로 가입한 회원에게만 보내고, 없는 회원이어도 응답은 같다. */
    public SendEmailCodeResponse sendPasswordResetCode(String rawEmail) {
        if (!canSendMail()) {
            throw new BusinessException(ErrorCode.EMAIL_SEND_FAILED);
        }
        String email = AuthService.normalizeEmail(rawEmail);
        boolean member = userRepository.findByEmail(email).filter(User::isLocal).isPresent();
        return send(email, PASSWORD_RESET, "[댕산책] 비밀번호 찾기 인증코드", member);
    }

    private SendEmailCodeResponse send(String email, String purpose, String subject, boolean deliver) {
        String code = "%06d".formatted(RANDOM.nextInt(1_000_000));
        Long id = reserve(hash(purpose, email), code);
        if (deliver) {
            try {
                emailSender.send(email, subject, html(code));
            } catch (RuntimeException e) {
                // 받지 못한 코드 때문에 60초를 기다리거나 하루 횟수가 줄지 않게 한다
                repository.deleteById(id);
                throw e;
            }
        }
        log.info("인증코드 발송 요청 email={} 용도={} sent={}", mask(email), purpose, deliver);
        return new SendEmailCodeResponse(CODE_TTL.toSeconds(), RESEND_INTERVAL.toSeconds());
    }

    /** 같은 이메일로 동시에 여러 번 눌러도 제한을 넘지 않도록 한 번에 하나씩 처리한다 (서버 1대 기준). */
    private synchronized Long reserve(String emailHash, String code) {
        return transaction.execute(status -> {
            LocalDateTime now = LocalDateTime.now();
            repository.findFirstByEmailHashOrderByIdDesc(emailHash)
                    .filter(last -> last.getCreatedAt().plus(RESEND_INTERVAL).isAfter(now))
                    .ifPresent(last -> {
                        throw new BusinessException(ErrorCode.EMAIL_CODE_RESEND_TOO_SOON);
                    });
            if (repository.countByEmailHashAndCreatedAtGreaterThanEqual(emailHash, now.toLocalDate().atStartOfDay()) >= MAX_SENDS_PER_DAY) {
                throw new BusinessException(ErrorCode.EMAIL_CODE_DAILY_LIMIT);
            }
            return repository.save(new EmailVerification(emailHash, hash("code:" + emailHash, code), now, now.plus(CODE_TTL))).getId();
        });
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public VerifyEmailCodeResponse verifyCode(String rawEmail, String code) {
        LocalDateTime now = LocalDateTime.now();
        EmailVerification verification = checkCode(hash(SIGNUP, AuthService.normalizeEmail(rawEmail)), code, now);
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        verification.verified(hash("token", token), now, now.plus(TOKEN_TTL));
        return new VerifyEmailCodeResponse(token, TOKEN_TTL.toSeconds());
    }

    /** 비밀번호 찾기 코드를 확인하고 바로 쓴 것으로 처리한다. 틀린 횟수는 오류가 나도 남긴다. */
    @Transactional(noRollbackFor = BusinessException.class)
    public void consumePasswordResetCode(String normalizedEmail, String code) {
        LocalDateTime now = LocalDateTime.now();
        checkCode(hash(PASSWORD_RESET, normalizedEmail), code, now).used(now);
    }

    private EmailVerification checkCode(String emailHash, String code, LocalDateTime now) {
        // 가장 최근에 보낸 코드만 유효하다
        EmailVerification verification = repository.findFirstByEmailHashOrderByIdDesc(emailHash)
                .flatMap(latest -> repository.findByIdForUpdate(latest.getId()))
                .orElseThrow(() -> new BusinessException(ErrorCode.EMAIL_CODE_EXPIRED));
        if (verification.isLocked()) {
            throw new BusinessException(ErrorCode.EMAIL_CODE_TOO_MANY_ATTEMPTS);
        }
        if (!verification.getCodeExpiresAt().isAfter(now)) {
            throw new BusinessException(ErrorCode.EMAIL_CODE_EXPIRED);
        }
        if (!matches(verification.getCodeHash(), hash("code:" + emailHash, code))) {
            verification.fail();
            throw new BusinessException(verification.isLocked()
                    ? ErrorCode.EMAIL_CODE_TOO_MANY_ATTEMPTS : ErrorCode.EMAIL_CODE_MISMATCH);
        }
        return verification;
    }

    /** 가입 때 토큰을 확인하고 지운다. 다른 이메일의 토큰·만료·이미 쓴 토큰이면 EMAIL_VERIFICATION_REQUIRED. */
    @Transactional
    public void consumeToken(String normalizedEmail, String token) {
        EmailVerification verification = repository.findByTokenHash(hash("token", token))
                .filter(v -> v.getEmailHash().equals(hash(SIGNUP, normalizedEmail)))
                .filter(v -> v.getTokenExpiresAt().isAfter(LocalDateTime.now()))
                .orElseThrow(() -> new BusinessException(ErrorCode.EMAIL_VERIFICATION_REQUIRED));
        repository.delete(verification);
    }

    @Scheduled(cron = "0 10 4 * * *")
    @Transactional
    public void purgeOld() {
        repository.deleteCreatedBefore(LocalDateTime.now().minusDays(2));
    }

    static String mask(String email) {
        int at = email.indexOf('@');
        return (at > 0 ? email.charAt(0) : '*') + "***";
    }

    private static String html(String code) {
        return """
                <div style="font-family:sans-serif;color:#2E2925;line-height:1.6">
                  <p>댕산책 인증코드: <strong style="font-size:22px;letter-spacing:3px">%s</strong> (5분 내 입력)</p>
                  <p style="color:#655D56;font-size:13px">요청하지 않았다면 이 메일을 무시해 주세요.</p>
                </div>
                """.formatted(code);
    }

    // 6자리 코드는 경우의 수가 적어 단순 해시로는 되돌릴 수 있으므로 서버 비밀키를 넣은 HMAC 을 쓴다
    private String hash(String purpose, String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(jwtProperties.secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(("email-verification:" + purpose + ":" + value).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static boolean matches(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.US_ASCII), b.getBytes(StandardCharsets.US_ASCII));
    }
}
