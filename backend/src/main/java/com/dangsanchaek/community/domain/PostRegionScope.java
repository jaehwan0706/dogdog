package com.dangsanchaek.community.domain;

/**
 * 게시글 목록의 동네 범위. CITY: 내 동네가 속한 시(천안시 전체·아산시·성동구 등) 글 — 일반 회원은 이것만 쓴다.
 * DONG: 내 행정동 글만 (사용자가 많아지면 쓸 수 있도록 남겨 둠).
 * ALL: 지역 상관없이 전체 글 (관리자만, 동네를 설정하지 않아도 된다)
 */
public enum PostRegionScope {
    DONG,
    CITY,
    ALL
}
