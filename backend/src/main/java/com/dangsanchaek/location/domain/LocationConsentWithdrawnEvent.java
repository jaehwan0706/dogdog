package com.dangsanchaek.location.domain;

/** 위치정보 동의 철회. 같은 트랜잭션 안에서 각 도메인이 저장된 위치 데이터를 지운다. */
public record LocationConsentWithdrawnEvent(Long userId) {
}
