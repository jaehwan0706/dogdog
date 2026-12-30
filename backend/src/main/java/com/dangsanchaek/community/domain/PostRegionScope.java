package com.dangsanchaek.community.domain;

/**
 * 게시글 목록의 동네 범위.
 * NEARBY: 내 동네에서 설정한 반경(radius_km, 기본 5km) 안의 행정동 글 — 당근마켓의 동네 범위와 같은 개념. 앱 기본값.
 * CITY: 내 동네가 속한 시(천안시 전체·아산시·성동구 등) 글 (예전 버전과의 호환용으로 남겨 둠).
 * DONG: 내 행정동 글만 (사용자가 많아지면 쓸 수 있도록 남겨 둠).
 * COUNTRY: 전국의 자유게시판 글만 (가까운 글이 없을 때 앱이 보여 준다. 만날 시간·장소가 있는 모집 글은 넣지 않는다).
 * ALL: 지역 상관없이 전체 글 (관리자만, 동네를 설정하지 않아도 된다)
 */
public enum PostRegionScope {
    DONG,
    CITY,
    NEARBY,
    COUNTRY,
    ALL
}
