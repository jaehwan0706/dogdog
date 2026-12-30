package com.dangsanchaek.walk.domain;

import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.common.entity.BaseTimeEntity;
import com.dangsanchaek.dog.domain.Dog;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 산책 1회 기록. 시작하면 IN_PROGRESS 로 만들고, 산책 중 경로 좌표(WalkPoint)를 나눠 받은 뒤
 * 종료할 때 거리·시간을 확정해 FINISHED 로 바꾼다.
 */
@Getter
@Entity
@Table(name = "walks")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Walk extends BaseTimeEntity {

    /** 이보다 짧으면 산책 횟수에 넣지 않는다. 앱의 MIN_COUNTED_WALK_METERS 와 같은 값 */
    public static final int MIN_COUNTED_METERS = 50;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User owner;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dog_id")
    private Dog dog;

    // dog은 구버전 앱 호환용 대표 반려견. 모든 동반 반려견은 walk_dogs에 연결한다.
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "walk_dogs",
            joinColumns = @JoinColumn(name = "walk_id"),
            inverseJoinColumns = @JoinColumn(name = "dog_id"))
    @OrderBy("id ASC")
    private Set<Dog> dogs = new LinkedHashSet<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private WalkStatus status;

    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @Column(name = "distance_meters", nullable = false)
    private int distanceMeters;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    private Walk(User owner, List<Dog> dogs, LocalDateTime startedAt) {
        this.owner = owner;
        this.dog = dogs.isEmpty() ? null : dogs.getFirst();
        this.dogs.addAll(dogs);
        this.status = WalkStatus.IN_PROGRESS;
        this.startedAt = startedAt;
    }

    public static Walk start(User owner, Dog dog, LocalDateTime now) {
        return new Walk(owner, dog == null ? List.of() : List.of(dog), now);
    }

    public static Walk startGroup(User owner, List<Dog> dogs, LocalDateTime now) {
        return new Walk(owner, dogs, now);
    }

    public List<Dog> getParticipants() {
        // 이전 앱/데이터는 join row가 없을 수 있으므로 기존 dog_id도 포함한다.
        List<Dog> participants = new ArrayList<>();
        if (dog != null) participants.add(dog);
        for (Dog candidate : dogs) {
            if (dog == null || !dog.getId().equals(candidate.getId())) participants.add(candidate);
        }
        return participants;
    }

    public boolean includesDog(Long dogId) {
        return getParticipants().stream().anyMatch(participant -> participant.getId().equals(dogId));
    }

    public void finish(LocalDateTime now, int distanceMeters) {
        this.status = WalkStatus.FINISHED;
        this.endedAt = now;
        this.distanceMeters = distanceMeters;
        this.durationSeconds = (int) Math.max(0, Duration.between(startedAt, now).toSeconds());
    }

    public boolean isOwnedBy(Long userId) {
        return owner.getId().equals(userId);
    }

    /** 산책 횟수·습관 계산에 넣는 산책인지. 시작하자마자 끝낸 기록(0m 등)은 남겨 두되 세지 않는다 */
    public boolean isCounted() {
        return distanceMeters >= MIN_COUNTED_METERS;
    }

    public boolean isInProgress() {
        return status == WalkStatus.IN_PROGRESS;
    }
}
