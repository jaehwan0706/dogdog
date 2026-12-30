package com.dangsanchaek.push.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class PushDtos {

    private PushDtos() {
    }

    /** 둘 다 끄면 이 기기의 토큰을 지운다. */
    public record PushTokenRequest(
            @NotNull @Size(max = 200) @Pattern(regexp = "Expo(nent)?PushToken\\[[^\\[\\]]+]") String token,
            @NotNull Boolean comments,
            @NotNull Boolean recruits
    ) {
    }
}
