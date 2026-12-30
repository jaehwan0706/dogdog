package com.dangsanchaek.community.domain;

/** 다른 사람이 내 글에 반응했을 때 발행. 저장이 확정된 뒤 recipientId 에게 푸시를 보낸다. */
public record PostActivityEvent(Type type, Long recipientId, Long actorId, Long postId) {

    public enum Type { COMMENT, REPLY, JOIN }
}
