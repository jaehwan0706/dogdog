package com.dangsanchaek.insight.service;

import java.util.regex.Pattern;

/** 오류 문구에 섞일 수 있는 개인정보(이메일, 토큰, 주소의 검색어, 좌표·전화번호 같은 긴 숫자)를 저장하기 전에 지운다. */
final class ErrorSanitizer {

    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+");
    private static final Pattern PUSH_TOKEN = Pattern.compile("Expo(nent)?PushToken\\[[^]]*]?");
    private static final Pattern URL_QUERY = Pattern.compile("(https?://[^\\s?#]*)[?#][^\\s)]*");
    private static final Pattern DECIMAL = Pattern.compile("-?\\d{1,3}\\.\\d{3,}");
    private static final Pattern PHONE = Pattern.compile("\\d{2,4}-\\d{3,4}-\\d{4}");
    /** JWT·서명·해시처럼 길게 이어진 문자. 숫자가 들어 있을 때만 (긴 함수 이름은 남긴다) */
    private static final Pattern SECRET = Pattern.compile("(?=[A-Za-z_.-]*\\d)[A-Za-z0-9_.-]{40,}");
    private static final Pattern LONG_NUMBER = Pattern.compile("\\d{8,}");

    private ErrorSanitizer() {
    }

    static String clean(String value, int maxLength) {
        if (value == null) return null;
        String result = EMAIL.matcher(value).replaceAll("[email]");
        result = PUSH_TOKEN.matcher(result).replaceAll("[token]");
        result = URL_QUERY.matcher(result).replaceAll("$1");
        result = PHONE.matcher(result).replaceAll("[number]");
        result = DECIMAL.matcher(result).replaceAll("[number]");
        result = SECRET.matcher(result).replaceAll("[token]");
        result = LONG_NUMBER.matcher(result).replaceAll("[number]");
        return result.length() > maxLength ? result.substring(0, maxLength) : result;
    }
}
