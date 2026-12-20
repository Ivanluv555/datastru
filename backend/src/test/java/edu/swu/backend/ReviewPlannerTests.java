package edu.swu.backend;

import edu.swu.backend.core.algorithm.ReviewPlanner;
import edu.swu.backend.core.algorithm.ReviewPlanner.*;
import java.util.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ReviewPlannerTests {
    private final ReviewPlanner planner = new ReviewPlanner();

    private Exam exam(int score, int pass, List<Topic> topics) {
        return new Exam(1, score, BigDecimal.valueOf(pass), BigDecimal.ZERO, BigDecimal.ONE, BigDecimal.ONE, topics);
    }

    @Test
    void choosesShortestCappedGainAndStableTie() {
        var exams = List.of(exam(75, 60, List.of(
                new Topic(1, 240, 30), new Topic(2, 60, 25), new Topic(3, 60, 25))));
        for (Goal goal : Goal.values()) {
            assertEquals(new Solution(60, List.of(new Allocation(2, 60, 25))), planner.solve(exams, 300, goal));
        }
    }

    @Test
    void allocatesOnlyUsefulMinutesAndHandlesLargeDurations() {
        for (Goal goal : Goal.values()) {
            var exam = List.of(exam(40, 60, List.of(new Topic(1, 30, 30))));
            assertEquals(new Solution(20, List.of(new Allocation(1, 20, 20))), planner.solve(exam, 20, goal));
            var slow = List.of(exam(0, 60, List.of(new Topic(1, 7, 2))));
            assertEquals(new Solution(0, List.of()), planner.solve(slow, 3, goal));
            assertEquals(new Solution(4, List.of(new Allocation(1, 4, 1))), planner.solve(slow, 6, goal));
            var fast = List.of(exam(99, 100, List.of(new Topic(1, 2, 7))));
            assertEquals(new Solution(1, List.of(new Allocation(1, 1, 3))), planner.solve(fast, 2, goal));
            var huge = List.of(exam(0, 60, List.of(new Topic(1, Long.MAX_VALUE, 100))));
            long half = Long.MAX_VALUE / 2 + 1;
            assertEquals(new Solution(half, List.of(new Allocation(1, half, 50))), planner.solve(huge, half, goal));
        }
    }

    @Test
    void matchesExhaustiveSearchOnSmallMultiTopicCases() {
        Random random = new Random(212);
        for (int sample = 0; sample < 60; sample++) {
            var exams = new ArrayList<Exam>();
            long id = 0;
            for (int i = 0; i < 3; i++) {
                var group = new ArrayList<Topic>();
                int topicCount = random.nextInt(3);
                for (int j = 0; j < topicCount; j++) {
                    group.add(new Topic(++id, random.nextInt(1, 6), random.nextInt(1, 55)));
                }
                exams.add(new Exam(i + 1, random.nextInt(101), BigDecimal.valueOf(random.nextInt(1, 101)),
                        BigDecimal.valueOf(random.nextInt(101)), BigDecimal.valueOf(random.nextInt(1, 51), 1),
                        BigDecimal.valueOf(random.nextInt(101), 2), group));
            }
            int budget = random.nextInt(21);
            for (Goal goal : Goal.values()) {
                var actual = planner.solve(exams, budget, goal);
                var selected = new HashMap<Long, Allocation>();
                for (var a : actual.allocations()) assertNull(selected.put(a.topicId(), a));
                long used = 0;
                int passed = 0, gain = 0;
                for (var exam : exams) {
                    int score = exam.score();
                    for (var topic : exam.topics()) {
                        var a = selected.remove(topic.id());
                        if (a == null) continue;
                        assertTrue(a.minutes() > 0 && a.minutes() <= topic.minutes());
                        assertEquals(topic.gain() * a.minutes() / topic.minutes(), a.gain());
                        used += a.minutes();
                        score = Math.min(100, score + a.gain());
                    }
                    gain += exam.weightedGain(score - exam.score()).movePointRight(3).intValueExact();
                    passed += exam.earned(score).movePointRight(1).intValueExact();
                }
                assertTrue(selected.isEmpty());
                assertEquals(used, actual.minutes());
                assertTrue(actual.minutes() <= budget);
                assertEquals(enumerate(exams, goal, budget, 0, 0, 0, 0, 0),
                        utility(goal, gain, passed) - used);
            }
        }
    }

    // 独立逐分钟枚举，不使用求解器的增益阈值或剪枝。
    private long enumerate(List<Exam> exams, Goal goal, int left, int i, int j, int sum, int gain, int passed) {
        if (i == exams.size()) return utility(goal, gain, passed);
        var exam = exams.get(i);
        if (j == exam.topics().size()) {
            int score = Math.min(100, exam.score() + sum);
            int credits = exam.credits().movePointRight(1).intValueExact();
            int percent = exam.weight().movePointRight(2).intValueExact();
            int grade = score * percent + exam.usual().intValueExact() * (100 - percent);
            return enumerate(exams, goal, left, i + 1, 0, 0, gain + (score - exam.score()) * percent * credits,
                    passed + (grade >= exam.pass().intValueExact() * 100 ? credits : 0));
        }
        var topic = exam.topics().get(j);
        long best = Long.MIN_VALUE;
        for (int m = 0; m <= Math.min(left, topic.minutes()); m++) {
            int extra = (int) (m * topic.gain() / topic.minutes());
            best = Math.max(best, enumerate(exams, goal, left - m, i, j + 1, sum + extra, gain, passed) - m);
        }
        return best;
    }

    private long utility(Goal goal, int gain, int passed) {
        // 学分放大 10 倍，收益放大 1000 倍；三科最多 150 和 1500000，预算至多 20。
        return (goal == Goal.A ? gain * 151L + passed : passed * 1500001L + gain) * 21;
    }
}
