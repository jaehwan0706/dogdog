package com.dangsanchaek.infra.service;

import com.dangsanchaek.infra.service.FileStorage.CleanupResult;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 숨은 정보를 지우기 전에 올라온 사진을 관리자가 확인하고 정리한다.
 * 요청 하나가 길어지지 않도록 조금씩 처리하고, 앱이 nextCursor 가 없을 때까지 이어서 부른다.
 */
@Service
@RequiredArgsConstructor
public class PhotoCleanupService {

    private static final int BATCH_SIZE = 10;

    private final JdbcTemplate jdbc;
    private final FileStorage fileStorage;

    /**
     * @param found      숨은 정보가 있던 사진 수 (apply 면 정리까지 끝난 수)
     * @param failed     파일이 없거나 읽지 못해 그대로 둔 수
     * @param nextCursor 이어서 부를 때 보낼 값. 끝났으면 null
     */
    public record PhotoCleanupResponse(int checked, int found, int failed, String nextCursor) {
    }

    public PhotoCleanupResponse run(String cursor, boolean apply) {
        List<String> keys = jdbc.queryForList("""
                select k from (
                    select image_key as k from photo_pins
                    union select image_url from post_images
                    union select profile_image_key from dogs where profile_image_key is not null
                ) photos where k > ? order by k limit ?""", String.class, cursor == null ? "" : cursor, BATCH_SIZE);
        int found = 0;
        int failed = 0;
        for (String key : keys) {
            CleanupResult result = fileStorage.cleanMetadata(key, apply);
            if (result == CleanupResult.FOUND) found++;
            if (result == CleanupResult.FAILED) failed++;
        }
        return new PhotoCleanupResponse(keys.size(), found, failed, keys.size() < BATCH_SIZE ? null : keys.getLast());
    }
}
