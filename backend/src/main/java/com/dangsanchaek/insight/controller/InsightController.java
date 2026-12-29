package com.dangsanchaek.insight.controller;

import com.dangsanchaek.insight.dto.InsightDtos.ClientErrorResponse;
import com.dangsanchaek.insight.dto.InsightDtos.ClientErrorsRequest;
import com.dangsanchaek.insight.dto.InsightDtos.UsageResponse;
import com.dangsanchaek.insight.service.InsightService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class InsightController {

    private final InsightService insightService;

    /** 앱 오류 보고 (로그인한 앱만). 보낸 회원은 저장하지 않는다. */
    @PostMapping("/client-errors")
    public ResponseEntity<Void> report(@Valid @RequestBody ClientErrorsRequest request) {
        insightService.reportErrors(request.errors());
        return ResponseEntity.noContent().build();
    }

    /** 최근 days 일(7~90) 가입자의 이용 단계 */
    @GetMapping("/admin/insights/usage")
    public UsageResponse usage(@RequestParam(defaultValue = "30") int days) {
        return insightService.getUsage(Math.clamp(days, 7, 90));
    }

    /** 최근에 난 앱 오류 50종 */
    @GetMapping("/admin/insights/errors")
    public List<ClientErrorResponse> errors() {
        return insightService.getRecentErrors();
    }
}
