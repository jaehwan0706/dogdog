package com.dangsanchaek.auth.domain;

/** 로그인하거나 앱을 열어 토큰을 새로 받을 때 발행. */
public record UserSignedInEvent(Long userId) {
}
