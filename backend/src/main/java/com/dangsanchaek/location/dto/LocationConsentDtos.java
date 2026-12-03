package com.dangsanchaek.location.dto;

import com.dangsanchaek.location.domain.LocationConsent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class LocationConsentDtos {

    private LocationConsentDtos() {
    }

    /** @param termsVersion 앱이 화면에 보여준 약관 버전 */
    public record LocationConsentRequest(@NotBlank @Size(max = 20) String termsVersion) {
    }

    /** 동의한 적이 없으면 agreed=false 이고 나머지는 null. 철회했으면 decidedAt 은 철회 일시. */
    public record LocationConsentResponse(boolean agreed, String termsVersion, LocalDateTime decidedAt) {
        public static LocationConsentResponse from(LocationConsent consent) {
            return new LocationConsentResponse(consent.isAgreed(), consent.getTermsVersion(), consent.getCreatedAt());
        }

        public static LocationConsentResponse none() {
            return new LocationConsentResponse(false, null, null);
        }
    }
}
