package com.dangsanchaek.health.service;

import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.dog.repository.DogRepository;
import com.dangsanchaek.health.domain.DogHealthRecord;
import com.dangsanchaek.health.dto.HealthDtos.HealthImportItem;
import com.dangsanchaek.health.dto.HealthDtos.HealthImportResponse;
import com.dangsanchaek.health.dto.HealthDtos.HealthRecordRequest;
import com.dangsanchaek.health.dto.HealthDtos.HealthRecordResponse;
import com.dangsanchaek.health.repository.DogHealthRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** 반려견 건강 기록. 보호자 본인만 볼 수 있고, 남의 반려견은 DOG_NOT_FOUND 로 응답한다. */
@Service
@RequiredArgsConstructor
public class HealthService {

    private final DogHealthRecordRepository repository;
    private final DogRepository dogRepository;

    @Transactional(readOnly = true)
    public List<HealthRecordResponse> getMonth(Long userId, Long dogId, YearMonth month) {
        dogRepository.findById(dogId).filter(dog -> dog.isOwnedBy(userId))
                .orElseThrow(() -> new BusinessException(ErrorCode.DOG_NOT_FOUND));
        return repository.findAllByDogIdAndRecordDateBetweenOrderByRecordDateAsc(dogId, month.atDay(1), month.atEndOfMonth())
                .stream().map(HealthRecordResponse::from).toList();
    }

    /** 같은 날짜를 다시 저장하면 바꿔 쓴다. */
    @Transactional
    public HealthRecordResponse save(Long userId, Long dogId, LocalDate date, HealthRecordRequest request) {
        lockDog(userId, dogId);
        checkDate(date);
        DogHealthRecord entity = repository.findByDogIdAndRecordDate(dogId, date)
                .orElseGet(() -> new DogHealthRecord(dogId, date));
        request.applyTo(entity);
        return HealthRecordResponse.from(repository.save(entity));
    }

    @Transactional
    public void delete(Long userId, Long dogId, LocalDate date) {
        lockDog(userId, dogId);
        repository.findByDogIdAndRecordDate(dogId, date).ifPresent(repository::delete);
    }

    /** 기기에만 있던 기록 옮기기. 여러 번 불러도 결과가 같고, 서버에 이미 있는 날짜는 덮어쓰지 않는다. */
    @Transactional
    public HealthImportResponse importRecords(Long userId, Long dogId, List<HealthImportItem> items) {
        lockDog(userId, dogId);
        items.forEach(item -> checkDate(item.date()));
        Set<LocalDate> saved = new HashSet<>(repository.findExistingDates(dogId, items.stream().map(HealthImportItem::date).toList()));
        int imported = 0;
        for (HealthImportItem item : items) {
            if (!saved.add(item.date())) continue;
            DogHealthRecord entity = new DogHealthRecord(dogId, item.date());
            item.record().applyTo(entity);
            repository.save(entity);
            imported++;
        }
        return new HealthImportResponse(imported);
    }

    /** 같은 날짜를 동시에 저장해도 한 건만 남도록 반려견 단위로 잠근다. */
    private void lockDog(Long userId, Long dogId) {
        dogRepository.findOwnedForUpdate(userId, dogId)
                .orElseThrow(() -> new BusinessException(ErrorCode.DOG_NOT_FOUND));
    }

    /** 해외에서는 기기 날짜가 서버보다 하루 빠를 수 있어 내일까지 받는다. */
    private static void checkDate(LocalDate date) {
        if (date.isAfter(LocalDate.now().plusDays(1)) || date.getYear() < 2000) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
    }
}
