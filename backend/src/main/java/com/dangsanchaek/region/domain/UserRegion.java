package com.dangsanchaek.region.domain;

import com.dangsanchaek.common.entity.BaseTimeEntity;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 회원이 설정한 동네 (회원당 1개). 다시 설정하면 덮어쓴다. */
@Getter
@Entity
@Table(name = "user_regions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserRegion extends BaseTimeEntity {

    @Id
    private Long userId;

    @Embedded
    private Region region;

    public UserRegion(Long userId, Region region) {
        this.userId = userId;
        this.region = region;
    }

    public void change(Region region) {
        this.region = region;
    }
}
