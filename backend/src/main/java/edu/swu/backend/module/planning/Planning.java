package edu.swu.backend.module.planning;

import edu.swu.backend.core.algorithm.ReviewPlanner.Goal;
import edu.swu.backend.core.algorithm.ReviewPlanner.Allocation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.math.BigDecimal;

public final class Planning {
    private Planning() {}
    private static final long MAX_ID = 9007199254740991L;

    public record Draft(@PositiveOrZero Long budgetMinutes, Goal goal,
                        @NotNull List<@NotNull @Valid DraftExam> exams) {}
    public record DraftExam(@NotNull @Positive @Max(MAX_ID) Long examId, @NotNull Boolean selected,
                            @Min(0) @Max(100) Integer currentScore, @Min(0) @Max(100) BigDecimal usualScore,
                            @NotNull @Min(1) @Max(100) BigDecimal passScore) {}

    public record Snapshot(@NotNull @PositiveOrZero Long budgetMinutes, @NotNull Goal goal,
                           @NotNull List<@NotNull @Valid ExamInput> exams) {}
    public record ExamInput(@NotNull @Positive @Max(MAX_ID) Long examId,
                            @NotNull @Min(0) @Max(100) Integer currentScore,
                            @NotNull @Min(0) @Max(100) BigDecimal usualScore,
                            @NotNull @Min(1) @Max(100) BigDecimal passScore,
                            @NotNull @Positive BigDecimal credits,
                            @NotNull @Min(0) @Max(100) BigDecimal finalWeightPercent,
                            @NotNull List<@NotNull @Valid TopicInput> topics) {}
    public record TopicInput(@NotNull @Positive @Max(MAX_ID) Long topicId, @NotNull @Positive Long minutes,
                             @NotNull @Min(1) @Max(100) Integer gain) {}
    public record Score(long examId, int currentScore, BigDecimal passScore, int estimatedScore,
                        BigDecimal currentGrade, BigDecimal estimatedGrade, BigDecimal earnedCredits) {}
    public record Result(Goal goal, long budgetMinutes, long totalMinutes, long usedMinutes,
                         long remainingMinutes, int totalGain, int passedCount, int examCount,
                         BigDecimal weightedGain, BigDecimal averageGain, BigDecimal totalCredits,
                         BigDecimal currentCredits, BigDecimal earnedCredits, BigDecimal addedCredits,
                         List<Long> recommendedTopicIds, List<Long> deferredTopicIds,
                         List<Allocation> allocations, List<Score> scores) {}
}
