package com.dangsanchaek.community.domain;

/** 자유게시판(FREE) 글의 말머리. 다른 카테고리 글은 말머리가 없다(null). */
public enum PostTopic {
    /** 일상 (말머리를 고르지 않으면 이것) */
    DAILY,
    /** 질문 */
    QUESTION,
    /** 정보 */
    INFO,
    /** 자랑 */
    BRAG
}
