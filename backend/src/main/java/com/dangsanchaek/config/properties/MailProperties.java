package com.dangsanchaek.config.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 메일 발송 서버 (운영: Gmail SMTP).
 *
 * @param host     smtp.gmail.com
 * @param port     587 (STARTTLS)
 * @param username 보내는 Gmail 주소
 * @param password Gmail 앱 비밀번호 (계정 비밀번호가 아님)
 * @param fromName 받는 사람에게 보이는 이름
 */
@ConfigurationProperties("app.mail")
public record MailProperties(String host, int port, String username, String password, String fromName) {

    public boolean configured() {
        return host != null && !host.isBlank() && username != null && !username.isBlank()
                && password != null && !password.isBlank();
    }
}
