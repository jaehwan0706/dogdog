package com.dangsanchaek.push.domain;

import com.dangsanchaek.common.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 푸시를 받을 기기 하나. 기기마다 알림 종류를 켜고 끈다. */
@Getter
@Entity
@Table(name = "push_tokens")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PushToken extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, unique = true, length = 200)
    private String token;

    /** 내 글의 댓글, 내 댓글의 답글 */
    @Column(nullable = false)
    private boolean comments;

    /** 내 산책메이트·케어 품앗이 글의 참여 신청 */
    @Column(nullable = false)
    private boolean recruits;

    public PushToken(String token) {
        this.token = token;
    }

    /** 같은 기기에서 다른 계정으로 로그인하면 새 계정의 기기가 된다. */
    public void assign(Long userId, boolean comments, boolean recruits) {
        this.userId = userId;
        this.comments = comments;
        this.recruits = recruits;
    }
}
