package com.dangsanchaek.infra.mail;

import com.dangsanchaek.common.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class BrevoEmailSenderTest {

    private final SmtpEmailSender smtp = mock(SmtpEmailSender.class);
    private final RestClient.Builder http = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(http).build();

    @Test
    void 키가_있으면_메일_API로_보낸다() {
        BrevoEmailSender sender = new BrevoEmailSender(smtp, "test-key", "from@test.dev", http);
        server.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
                .andExpect(header("api-key", "test-key"))
                .andExpect(jsonPath("$.sender.email").value("from@test.dev"))
                .andExpect(jsonPath("$.to[0].email").value("to@test.dev"))
                .andExpect(jsonPath("$.htmlContent").value("본문"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        assertThat(sender.configured()).isTrue();
        sender.send("to@test.dev", "제목", "본문");
        server.verify();
    }

    @Test
    void 메일_API가_실패하면_발송_실패로_알린다() {
        BrevoEmailSender sender = new BrevoEmailSender(smtp, "test-key", "from@test.dev", http);
        server.expect(requestTo("https://api.brevo.com/v3/smtp/email")).andRespond(withServerError());
        assertThatThrownBy(() -> sender.send("to@test.dev", "제목", "본문")).isInstanceOf(BusinessException.class);
    }

    @Test
    void 키가_없으면_SMTP_설정을_따른다() {
        BrevoEmailSender sender = new BrevoEmailSender(smtp, "", "", http);
        assertThat(sender.configured()).isFalse();
        sender.send("to@test.dev", "제목", "본문");
        verify(smtp).send("to@test.dev", "제목", "본문");
    }
}
