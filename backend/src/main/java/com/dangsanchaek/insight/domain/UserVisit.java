package com.dangsanchaek.insight.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDate;

/** 회원이 앱을 쓴 날짜 (하루 한 줄) */
@Getter
@Entity
@Table(name = "user_visits")
@IdClass(UserVisit.Key.class)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class UserVisit {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Id
    @Column(name = "visit_date")
    private LocalDate visitDate;

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        private Long userId;
        private LocalDate visitDate;
    }
}
