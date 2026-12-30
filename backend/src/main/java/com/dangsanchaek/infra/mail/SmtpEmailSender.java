package com.dangsanchaek.infra.mail;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.config.properties.MailProperties;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.Properties;

/** SMTP 발송 (Gmail). 받는 주소와 본문은 로그에 남기지 않는다. */
@Slf4j
@Component
public class SmtpEmailSender implements EmailSender {

    private final MailProperties properties;
    private final JavaMailSenderImpl mailSender = new JavaMailSenderImpl();

    public SmtpEmailSender(MailProperties properties) {
        this.properties = properties;
        if (!properties.configured()) return;
        mailSender.setHost(properties.host().strip());
        mailSender.setPort(properties.port());
        mailSender.setUsername(properties.username().strip());
        // Gmail 앱 비밀번호는 네 글자씩 띄어 보여주므로 공백을 없앤다
        mailSender.setPassword(properties.password().replaceAll("\\s", ""));
        mailSender.setDefaultEncoding(StandardCharsets.UTF_8.name());
        Properties smtp = mailSender.getJavaMailProperties();
        smtp.put("mail.smtp.auth", "true");
        smtp.put("mail.smtp.connectiontimeout", "5000");
        smtp.put("mail.smtp.timeout", "10000");
        smtp.put("mail.smtp.writetimeout", "10000");
        if (properties.port() == 465) {
            smtp.put("mail.smtp.ssl.enable", "true");
        } else {
            smtp.put("mail.smtp.starttls.enable", "true");
            smtp.put("mail.smtp.starttls.required", "true");
        }
    }

    @Override
    public boolean configured() {
        return properties.configured();
    }

    @Override
    public void send(String to, String subject, String html) {
        if (!properties.configured()) {
            log.warn("MAIL_* 환경변수가 없어 메일을 보내지 못했습니다.");
            throw new BusinessException(ErrorCode.EMAIL_SEND_FAILED);
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, StandardCharsets.UTF_8.name());
            helper.setFrom(new InternetAddress(properties.username().strip(), properties.fromName(), StandardCharsets.UTF_8.name()));
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(message);
        } catch (MessagingException | MailException | UnsupportedEncodingException e) {
            // 예외 메시지에 받는 주소가 들어 있을 수 있어 종류만 남긴다
            log.warn("메일 발송 실패: {}", e.getClass().getSimpleName());
            throw new BusinessException(ErrorCode.EMAIL_SEND_FAILED);
        }
    }
}
