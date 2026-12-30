package com.dangsanchaek.infra.service;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/**
 * 업로드 이미지 저장소. 지금은 서버 로컬 디스크(LocalFileStorage)이고,
 * S3/네이버 Object Storage 로 옮길 때는 이 인터페이스의 구현만 교체한다.
 * DB 에는 URL 이 아니라 key(예: photo-pins/3f2a....jpg)를 저장한다.
 */
public interface FileStorage {

    /** 실제 사진(jpeg/png/webp/heic)인지 확인하고 촬영 위치 등 숨은 정보를 지운 뒤 새 이름으로 저장한다. key 를 돌려준다. */
    String saveImage(String directory, MultipartFile file);

    /** 없는 key 여도 오류 없이 넘어간다. */
    void delete(String key);

    /** 일정 시간만 유효한 서명된 URL. 비공개 사진도 별도 인증 헤더 없이 &lt;img&gt; 로 열 수 있다. */
    String signedUrl(String key);

    /** 서명을 검증하고 파일을 연다. 서명이 틀리거나 만료됐거나 파일이 없으면 NOT_FOUND. */
    StoredFile open(String key, long expires, String signature);

    /** 이미 저장된 사진에 숨은 정보가 있는지 보고, apply 면 지운 사진으로 바꾼다. 읽지 못한 파일은 그대로 둔다. */
    CleanupResult cleanMetadata(String key, boolean apply);

    enum CleanupResult { CLEAN, FOUND, FAILED }

    record StoredFile(Resource resource, String contentType) {
    }
}
