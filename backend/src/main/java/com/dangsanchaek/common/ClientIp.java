package com.dangsanchaek.common;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 요청을 보낸 곳의 주소. 운영(Render) 앞단의 Cloudflare 가 CF-Connecting-IP 를 직접 채운다.
 * X-Forwarded-For 는 보낸 쪽이 앞에 가짜 값을 넣을 수 있어 쓰지 않는다. 저장하거나 로그로 남기지 않는다.
 */
public final class ClientIp {

    private static final int MAX_LENGTH = 45;

    private ClientIp() {
    }

    public static String of(HttpServletRequest request) {
        String forwarded = request.getHeader("CF-Connecting-IP");
        String ip = forwarded == null || forwarded.isBlank() ? String.valueOf(request.getRemoteAddr()) : forwarded.strip();
        return ip.length() > MAX_LENGTH ? ip.substring(0, MAX_LENGTH) : ip;
    }
}
