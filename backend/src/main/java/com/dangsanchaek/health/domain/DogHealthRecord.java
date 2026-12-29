package com.dangsanchaek.health.domain;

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

import java.time.LocalDate;

/** 반려견의 하루 건강 기록. 반려견을 지우면 DB 에서 함께 지워진다. */
@Getter
@Entity
@Table(name = "dog_health_records")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DogHealthRecord extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "dog_id", nullable = false)
    private Long dogId;

    @Column(name = "record_date", nullable = false)
    private LocalDate recordDate;

    @Column(nullable = false)
    private boolean vomiting;

    @Column(name = "vomit_type", length = 20)
    private String vomitType;

    @Column(name = "vomit_count", nullable = false)
    private int vomitCount;

    @Column(length = 20)
    private String appetite;

    @Column(length = 20)
    private String stool;

    @Column(length = 20)
    private String energy;

    @Column(nullable = false)
    private boolean treatment;

    @Column(nullable = false, length = 500)
    private String memo;

    public DogHealthRecord(Long dogId, LocalDate recordDate) {
        this.dogId = dogId;
        this.recordDate = recordDate;
    }

    public void change(boolean vomiting, String vomitType, int vomitCount, String appetite, String stool,
                       String energy, boolean treatment, String memo) {
        this.vomiting = vomiting;
        this.vomitType = vomiting ? vomitType : null;
        this.vomitCount = vomitCount;
        this.appetite = appetite;
        this.stool = stool;
        this.energy = energy;
        this.treatment = treatment;
        this.memo = memo == null ? "" : memo;
    }
}
