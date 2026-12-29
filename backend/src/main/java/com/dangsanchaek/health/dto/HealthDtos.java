package com.dangsanchaek.health.dto;

import com.dangsanchaek.health.domain.DogHealthRecord;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public final class HealthDtos {

    /** 기기에 있던 기록을 한 번에 옮길 수 있는 날짜 수 */
    public static final int MAX_IMPORT = 100;

    private HealthDtos() {
    }

    public record HealthRecordRequest(
            @NotNull Boolean vomiting,
            @Size(max = 20) String vomitType,
            @NotNull @Min(1) @Max(99) Integer vomitCount,
            @Pattern(regexp = "normal|reduced|none") String appetite,
            @Pattern(regexp = "normal|loose|constipation") String stool,
            @Pattern(regexp = "active|low") String energy,
            @NotNull Boolean treatment,
            @Size(max = 500, message = "메모는 500자까지 쓸 수 있어요.") String memo
    ) {
        public void applyTo(DogHealthRecord entity) {
            entity.change(vomiting, vomitType, vomitCount, appetite, stool, energy, treatment, memo);
        }
    }

    public record HealthImportItem(@NotNull LocalDate date, @NotNull @Valid HealthRecordRequest record) {
    }

    public record HealthImportRequest(@NotNull @Size(max = MAX_IMPORT) List<@NotNull @Valid HealthImportItem> records) {
    }

    /** imported: 새로 저장한 수. 서버에 이미 있던 날짜는 서버 기록을 그대로 두고 세지 않는다. */
    public record HealthImportResponse(int imported) {
    }

    public record HealthRecordResponse(
            LocalDate date, boolean vomiting, String vomitType, int vomitCount,
            String appetite, String stool, String energy, boolean treatment, String memo
    ) {
        public static HealthRecordResponse from(DogHealthRecord r) {
            return new HealthRecordResponse(r.getRecordDate(), r.isVomiting(), r.getVomitType(), r.getVomitCount(),
                    r.getAppetite(), r.getStool(), r.getEnergy(), r.isTreatment(), r.getMemo());
        }
    }
}
