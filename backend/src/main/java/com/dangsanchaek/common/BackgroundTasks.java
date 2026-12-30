package com.dangsanchaek.common;

import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * 응답을 기다리게 할 필요가 없는 부가 작업(푸시 발송, 방문 기록)을 요청 밖에서 차례로 처리한다.
 * 실패하거나 밀려도 원래 요청에는 영향이 없어야 하는 일에만 쓴다.
 */
@Slf4j
@Component
public class BackgroundTasks {

    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(1000), task -> {
        Thread thread = new Thread(task, "background-tasks");
        thread.setDaemon(true);
        return thread;
    });

    public void run(String name, Runnable task) {
        try {
            executor.execute(() -> {
                try {
                    task.run();
                } catch (RuntimeException e) {
                    log.warn("백그라운드 작업 실패 {}: {}", name, e.getClass().getSimpleName());
                }
            });
        } catch (RejectedExecutionException e) {
            log.warn("백그라운드 작업이 밀려 건너뜀: {}", name);
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdown();
    }
}
