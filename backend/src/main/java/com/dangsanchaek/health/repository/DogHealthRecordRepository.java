package com.dangsanchaek.health.repository;

import com.dangsanchaek.health.domain.DogHealthRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface DogHealthRecordRepository extends JpaRepository<DogHealthRecord, Long> {

    List<DogHealthRecord> findAllByDogIdAndRecordDateBetweenOrderByRecordDateAsc(Long dogId, LocalDate from, LocalDate to);

    Optional<DogHealthRecord> findByDogIdAndRecordDate(Long dogId, LocalDate recordDate);

    @Query("select r.recordDate from DogHealthRecord r where r.dogId = :dogId and r.recordDate in :dates")
    Set<LocalDate> findExistingDates(Long dogId, Collection<LocalDate> dates);
}
