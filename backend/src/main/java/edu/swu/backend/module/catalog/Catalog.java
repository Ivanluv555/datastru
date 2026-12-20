package edu.swu.backend.module.catalog;

import java.math.BigDecimal;
import java.time.LocalDate;
import jakarta.validation.constraints.*;

public final class Catalog {
    private Catalog() {}

    public record ExamInput(
            @NotBlank String name,
            @NotNull @Pattern(regexp = "[0-9]{4}-[0-9]{2}-[0-9]{2}", message = "请使用 YYYY-MM-DD 格式。") String examDate,
            @NotNull @Positive BigDecimal credits,
            @NotNull @Min(0) @Max(100) BigDecimal finalWeightPercent) {
        public ExamInput {
            if (name != null) name = name.strip();
        }
    }

    public record Exam(long id, String name, LocalDate examDate, BigDecimal credits,
                       BigDecimal finalWeightPercent) {}

    public record TopicInput(@NotBlank String name, @NotNull @Positive Long minutes,
                             @NotNull @Min(1) @Max(100) Integer gain) {
        public TopicInput {
            if (name != null) name = name.strip();
        }
    }

    public record Topic(long id, String name, long minutes, int gain) {}
}
