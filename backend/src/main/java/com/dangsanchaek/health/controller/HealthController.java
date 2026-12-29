package com.dangsanchaek.health.controller;

import com.dangsanchaek.common.security.LoginUser;
import com.dangsanchaek.health.dto.HealthDtos.HealthImportRequest;
import com.dangsanchaek.health.dto.HealthDtos.HealthImportResponse;
import com.dangsanchaek.health.dto.HealthDtos.HealthRecordRequest;
import com.dangsanchaek.health.dto.HealthDtos.HealthRecordResponse;
import com.dangsanchaek.health.service.HealthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** 반려견 건강 기록 (하루 한 건) */
@RestController
@RequestMapping("/dogs/{dogId}/health-records")
@RequiredArgsConstructor
public class HealthController {

    private final HealthService healthService;

    /** 한 달 기록 (month = yyyy-MM) */
    @GetMapping
    public List<HealthRecordResponse> month(@LoginUser Long userId, @PathVariable Long dogId,
                                            @RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month) {
        return healthService.getMonth(userId, dogId, month);
    }

    @PutMapping("/{date}")
    public HealthRecordResponse save(@LoginUser Long userId, @PathVariable Long dogId,
                                     @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                     @Valid @RequestBody HealthRecordRequest request) {
        return healthService.save(userId, dogId, date, request);
    }

    @DeleteMapping("/{date}")
    public ResponseEntity<Void> delete(@LoginUser Long userId, @PathVariable Long dogId,
                                       @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        healthService.delete(userId, dogId, date);
        return ResponseEntity.noContent().build();
    }

    /** 이용자가 동의했을 때만 앱이 부른다: 예전 버전이 기기에 저장한 기록 옮기기 */
    @PostMapping("/import")
    public HealthImportResponse importRecords(@LoginUser Long userId, @PathVariable Long dogId,
                                              @Valid @RequestBody HealthImportRequest request) {
        return healthService.importRecords(userId, dogId, request.records());
    }
}
