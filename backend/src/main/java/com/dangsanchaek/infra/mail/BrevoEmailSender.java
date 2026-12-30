package com.dangsanchaek.infra.mail;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Brevo 메일 API(HTTPS)로 보낸다. 운영(Render 무료 서버)은 SMTP 포트가 막혀 있어 SMTP 로는 보낼 수 없다.
 * BREVO_API_KEY 와 BREVO_SENDER_EMAIL(Brevo 에서 확인한 보내는 주소)이 없으면 SMTP 설정을 쓴다.
 * 받는 주소와 본문은 로그에 남기지 않는다.
 */
@Slf4j
@Primary
@Component
public class BrevoEmailSender implements EmailSender {

    private static final String FROM_NAME = "댕산책";

    private final SmtpEmailSender smtp;
    private final String apiKey;
    private final String senderEmail;
    private final RestClient http;

    @Autowired
    public BrevoEmailSender(SmtpEmailSender smtp, @Value("${BREVO_API_KEY:}") String apiKey,
                            @Value("${BREVO_SENDER_EMAIL:}") String senderEmail) {
        this(smtp, apiKey, senderEmail, RestClient.builder().requestFactory(requestFactory()));
    }

    BrevoEmailSender(SmtpEmailSender smtp, String apiKey, String senderEmail, RestClient.Builder http) {
        this.smtp = smtp;
        this.apiKey = apiKey.strip();
        this.senderEmail = senderEmail.strip();
        this.http = http.baseUrl("https://api.brevo.com").build();
    }

    @Override
    public boolean configured() {
        return brevoConfigured() || smtp.configured();
    }

    @Override
    public void send(String to, String subject, String html) {
        if (!brevoConfigured()) {
            smtp.send(to, subject, html);
            return;
        }
        try {
            http.post().uri("/v3/smtp/email")
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "sender", Map.of("name", FROM_NAME, "email", senderEmail),
                            "to", List.of(Map.of("email", to)),
                            "subject", subject,
                            "htmlContent", html))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            // 응답 본문에 받는 주소가 들어 있을 수 있어 종류만 남긴다
            log.warn("메일 발송 실패: {}", e.getClass().getSimpleName());
            throw new BusinessException(ErrorCode.EMAIL_SEND_FAILED);
        }
    }

    private boolean brevoConfigured() {
        return !apiKey.isEmpty() && !senderEmail.isEmpty();
    }

    private static SimpleClientHttpRequestFactory requestFactory() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        return factory;
    }
}
