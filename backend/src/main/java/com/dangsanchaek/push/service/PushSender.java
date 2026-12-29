package com.dangsanchaek.push.service;

import java.util.List;
import java.util.Map;
import java.util.Set;

public interface PushSender {

    /** 같은 내용을 여러 기기에 보내고, 앱이 지워져 더 이상 쓸 수 없는 토큰을 돌려준다. */
    Set<String> send(List<String> tokens, String title, String body, Map<String, Object> data);
}
