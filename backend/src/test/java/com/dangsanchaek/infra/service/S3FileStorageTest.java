package com.dangsanchaek.infra.service;

import com.dangsanchaek.support.TestImages;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.config.properties.JwtProperties;
import com.dangsanchaek.config.properties.StorageProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** S3 호환 저장소: 실제 Supabase 대신 S3Client 를 흉내 내서 저장·열기·삭제 흐름을 확인한다. */
class S3FileStorageTest {

    private S3Client s3;
    private S3FileStorage storage;

    @BeforeEach
    void setUp() {
        s3 = mock(S3Client.class);
        JwtProperties jwt = new JwtProperties("test-secret-test-secret-test-secret-1234", "test",
                Duration.ofMinutes(30), Duration.ofDays(14));
        FileUrlSigner signer = new FileUrlSigner(new StorageProperties(null, Duration.ofHours(1), null), jwt);
        storage = new S3FileStorage(s3, "uploads", signer);
    }

    @Test
    void 이미지를_버킷에_저장하고_서명된_주소로_다시_연다() throws Exception {
        byte[] bytes = TestImages.plain("png", 0xAA0000);
        String key = storage.saveImage("photo-pins", new MockMultipartFile("image", "a.png", "image/png", bytes));

        assertThat(key).matches("photo-pins/[0-9a-f-]{36}\\.png");
        ArgumentCaptor<PutObjectRequest> put = ArgumentCaptor.forClass(PutObjectRequest.class);
        verify(s3).putObject(put.capture(), any(RequestBody.class));
        assertThat(put.getValue().bucket()).isEqualTo("uploads");
        assertThat(put.getValue().key()).isEqualTo(key);
        assertThat(put.getValue().contentType()).isEqualTo("image/png");

        when(s3.getObject(any(GetObjectRequest.class))).thenReturn(new ResponseInputStream<>(
                GetObjectResponse.builder().build(), AbortableInputStream.create(new ByteArrayInputStream(bytes))));
        URI url = URI.create("http://x" + storage.signedUrl(key));
        assertThat(url.getPath()).isEqualTo("/files/" + key);
        long expires = Long.parseLong(query(url, "expires"));
        FileStorage.StoredFile file = storage.open(key, expires, query(url, "signature"));

        assertThat(file.contentType()).isEqualTo("image/png");
        assertThat(file.resource().getInputStream().readAllBytes()).isEqualTo(bytes);
    }

    @Test
    void 서명이_틀리거나_없는_파일이면_NOT_FOUND() {
        String key = "photo-pins/123e4567-e89b-12d3-a456-426614174000.jpg";
        URI url = URI.create("http://x" + storage.signedUrl(key));
        long expires = Long.parseLong(query(url, "expires"));

        assertThatThrownBy(() -> storage.open(key, expires, "wrong")).isInstanceOf(BusinessException.class);
        verify(s3, never()).getObject(any(GetObjectRequest.class));

        when(s3.getObject(any(GetObjectRequest.class))).thenThrow(NoSuchKeyException.builder().build());
        assertThatThrownBy(() -> storage.open(key, expires, query(url, "signature"))).isInstanceOf(BusinessException.class);
    }

    @Test
    void 이미지가_아니면_저장하지_않는다() {
        assertThatThrownBy(() -> storage.saveImage("photo-pins",
                new MockMultipartFile("image", "a.txt", "text/plain", new byte[]{1}))).isInstanceOf(BusinessException.class);
        verify(s3, never()).putObject(any(PutObjectRequest.class), any(RequestBody.class));
    }

    @Test
    void 예전_사진은_apply_일_때만_숨은_정보를_지워_다시_저장한다() {
        String key = "photo-pins/123e4567-e89b-12d3-a456-426614174000.jpg";
        when(s3.getObjectAsBytes(any(GetObjectRequest.class))).thenReturn(software.amazon.awssdk.core.ResponseBytes
                .fromByteArray(GetObjectResponse.builder().build(), TestImages.resource("gps.jpg")));

        assertThat(storage.cleanMetadata(key, false)).isEqualTo(FileStorage.CleanupResult.FOUND);
        verify(s3, never()).putObject(any(PutObjectRequest.class), any(RequestBody.class));
        assertThat(storage.cleanMetadata(key, true)).isEqualTo(FileStorage.CleanupResult.FOUND);
        verify(s3).putObject(any(PutObjectRequest.class), any(RequestBody.class));
        assertThat(storage.cleanMetadata("../etc/passwd", true)).isEqualTo(FileStorage.CleanupResult.FAILED);
    }

    @Test
    void 삭제는_올바른_key_만_버킷에서_지운다() {
        String key = "dogs/123e4567-e89b-12d3-a456-426614174000.webp";
        storage.delete(key);
        ArgumentCaptor<DeleteObjectRequest> delete = ArgumentCaptor.forClass(DeleteObjectRequest.class);
        verify(s3).deleteObject(delete.capture());
        assertThat(delete.getValue().key()).isEqualTo(key);

        storage.delete("../etc/passwd");
        verify(s3).deleteObject(any(DeleteObjectRequest.class));   // 잘못된 key 는 호출하지 않아 여전히 1번
    }

    private static String query(URI url, String name) {
        for (String pair : url.getRawQuery().split("&")) {
            String[] kv = pair.split("=", 2);
            if (kv[0].equals(name)) return kv[1];
        }
        throw new IllegalArgumentException(name);
    }
}
