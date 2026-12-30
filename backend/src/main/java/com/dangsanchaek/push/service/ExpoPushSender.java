package com.dangsanchaek.push.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Expo 푸시 서비스로 발송한다 (Expo → Apple APNs / Google FCM). 토큰은 로그에 남기지 않는다. */
@Slf4j
@Component
public class ExpoPushSender implements PushSender {

    /** 앱이 만드는 안드로이드 알림 채널 (frontend/src/store/pushNotifications.ts) */
    private static final String CHANNEL_ID = "community";

    private final RestClient client;

    /** EXPO_ACCESS_TOKEN 은 expo.dev 에서 '푸시 보안 강화'를 켰을 때만 필요하다. */
    public ExpoPushSender(@Value("${EXPO_ACCESS_TOKEN:}") String accessToken) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        RestClient.Builder builder = RestClient.builder().baseUrl("https://exp.host/--/api/v2/push").requestFactory(factory);
        if (!accessToken.isBlank()) builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken.strip());
        this.client = builder.build();
    }

    @Override
    public Set<String> send(List<String> tokens, String title, String body, Map<String, Object> data) {
        List<Map<String, Object>> messages = tokens.stream().map(token -> Map.of(
                "to", token, "title", title, "body", body, "data", data,
                "sound", "default", "channelId", CHANNEL_ID)).toList();
        Response response = client.post().uri("/send").contentType(MediaType.APPLICATION_JSON)
                .body(messages).retrieve().body(Response.class);
        Set<String> expired = new HashSet<>();
        if (response == null || response.data() == null) return expired;
        // 결과는 보낸 순서대로 온다
        for (int i = 0; i < Math.min(tokens.size(), response.data().size()); i++) {
            Ticket ticket = response.data().get(i);
            if (!"error".equals(ticket.status())) continue;
            String error = ticket.details() == null ? null : ticket.details().error();
            if ("DeviceNotRegistered".equals(error)) expired.add(tokens.get(i));
            else log.warn("푸시 발송 거부: {}", error);
        }
        return expired;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Response(List<Ticket> data) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Ticket(String status, Details details) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Details(String error) {
    }
}
