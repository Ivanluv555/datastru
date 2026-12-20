package edu.swu.backend.core.algorithm;

import java.math.BigDecimal;
import java.util.*;

/** 只处理本次快照；输入按考试 ID、知识点 ID 排序后，等价方案保留先遇到的一个。 */
public final class ReviewPlanner {
    public enum Goal { A, B }
    public record Topic(long id, long minutes, int gain) {}
    public record Exam(long id, int score, BigDecimal pass, BigDecimal usual,
                       BigDecimal credits, BigDecimal weight, List<Topic> topics) {
        public BigDecimal grade(int examScore) {
            return usual.add(BigDecimal.valueOf(examScore).subtract(usual).multiply(weight));
        }

        public BigDecimal earned(int examScore) {
            return grade(examScore).compareTo(pass) >= 0 ? credits : BigDecimal.ZERO;
        }

        public BigDecimal weightedGain(int gain) {
            return credits.multiply(weight).multiply(BigDecimal.valueOf(gain));
        }
    }
    /** 单项按投入时间折算的增益，尚未应用科目满分上限。 */
    public record Allocation(long topicId, long minutes, int gain) {}
    public record Solution(long minutes, List<Allocation> allocations) {
        public List<Long> topicIds() {
            return allocations.stream().map(Allocation::topicId).toList();
        }
    }

    private record Choice(long minutes, Allocation allocation, Choice previous) {}
    private record State(long minutes, BigDecimal weighted, BigDecimal earned, State previous, Choice choice) {}

    // 达到 g 分至少要 ceil(g * minutes / gain) 分钟。先拆商和余数，避免 long 乘法溢出。
    private static List<Allocation> durations(Topic topic, long budget) {
        int gain = topic.gain();
        long quotient = topic.minutes() / gain;
        long remainder = topic.minutes() % gain;
        var options = new ArrayList<Allocation>();
        long last = 0;
        for (int g = gain; g > 0; g--) {
            long minutes = quotient * g + (remainder * g + gain - 1) / gain;
            // 一分钟可能跨过多个分值，降序扫描只保留该时长实际达到的最高分。
            if (minutes > budget || minutes == last) continue;
            options.add(new Allocation(topic.id(), minutes, g));
            last = minutes;
        }
        return options;
    }

    // 科内分组背包：每项可跳过或选择一个时长。增益严格为正，逆序避免重复选择。
    private static Choice[] options(Exam exam, long budget) {
        int cap = 100 - exam.score();
        Choice[] best = new Choice[cap + 1];
        best[0] = new Choice(0, null, null);
        for (Topic topic : exam.topics()) {
            var durations = durations(topic, budget);
            for (int i = cap - 1; i >= 0; --i) {
                Choice before = best[i];
                if (before == null) continue;
                for (Allocation part : durations) {
                    if (part.minutes() > budget - before.minutes()) continue;
                    int gain = Math.min(cap, i + part.gain());
                    long minutes = before.minutes() + part.minutes();
                    if (best[gain] == null || minutes < best[gain].minutes()) {
                        best[gain] = new Choice(minutes, part, before);
                    }
                }
            }
        }
        return best;
    }

    public Solution solve(List<Exam> exams, long budget, Goal goal) {
        Comparator<State> byGain = Comparator.comparing(State::weighted);
        Comparator<State> byPass = Comparator.comparing(State::earned);
        Comparator<State> priority = goal == Goal.A ? byGain.thenComparing(byPass) : byPass.thenComparing(byGain);
        List<State> frontier = List.of(new State(0, BigDecimal.ZERO, BigDecimal.ZERO, null, null));
        for (Exam exam : exams) {
            Choice[] choices = options(exam, budget);
            var merged = new TreeMap<Long, State>();
            for (int gain = 0; gain < choices.length; gain++) {
                Choice choice = choices[gain];
                if (choice == null) continue;
                BigDecimal weighted = exam.weightedGain(gain);
                BigDecimal earned = exam.earned(exam.score() + gain);
                for (State prev : frontier) {
                    if (choice.minutes() > budget - prev.minutes()) break;
                    long minutes = prev.minutes() + choice.minutes();
                    State candidate = new State(minutes, prev.weighted().add(weighted),
                            prev.earned().add(earned), prev, choice);
                    State current = merged.get(minutes);
                    if (current == null || priority.compare(candidate, current) > 0) merged.put(minutes, candidate);
                }
            }
            // 按用时升序，只保留比所有更短方案严格更优的状态。
            frontier = new ArrayList<>();
            for (State candidate : merged.values()) {
                if (frontier.isEmpty() || priority.compare(candidate, frontier.getLast()) > 0) frontier.add(candidate);
            }
        }
        State best = frontier.getLast();
        List<Allocation> allocations = new ArrayList<>();
        for (State s = best; s.previous() != null; s = s.previous()) {
            for (Choice c = s.choice(); c.previous() != null; c = c.previous()) allocations.add(c.allocation());
        }
        allocations.sort(Comparator.comparingLong(Allocation::topicId));
        return new Solution(best.minutes(), List.copyOf(allocations));
    }
}
