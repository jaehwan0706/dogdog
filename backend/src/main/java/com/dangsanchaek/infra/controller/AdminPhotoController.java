package com.dangsanchaek.infra.controller;

import com.dangsanchaek.infra.service.PhotoCleanupService;
import com.dangsanchaek.infra.service.PhotoCleanupService.PhotoCleanupResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 관리자 전용 (/admin/** 는 SecurityConfig 에서 ADMIN 만 허용) */
@RestController
@RequestMapping("/admin/photos")
@RequiredArgsConstructor
public class AdminPhotoController {

    private final PhotoCleanupService photoCleanupService;

    public record PhotoCleanupRequest(@Size(max = 500) String cursor, boolean apply) {
    }

    /** 이미 올라온 사진의 숨은 정보 확인(apply=false) 또는 정리(apply=true) */
    @PostMapping("/metadata-cleanup")
    public PhotoCleanupResponse cleanup(@Valid @RequestBody PhotoCleanupRequest request) {
        return photoCleanupService.run(request.cursor(), request.apply());
    }
}
