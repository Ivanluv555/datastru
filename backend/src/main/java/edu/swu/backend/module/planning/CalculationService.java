package edu.swu.backend.module.planning;

import static edu.swu.backend.module.planning.Planning.*;
import edu.swu.backend.core.algorithm.ReviewPlanner;
import edu.swu.backend.core.algorithm.ReviewPlanner.Exam;
import edu.swu.backend.core.algorithm.ReviewPlanner.Topic;
import edu.swu.backend.module.common.ApiException;
import java.util.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.stereotype.Service;

@Service
public class CalculationService {
    private final ReviewPlanner planner = new ReviewPlanner();

    public Result calculate(Snapshot input) {
        if (input.exams().isEmpty()) {
            throw ApiException.badRequest("NO_EXAMS_SELECTED", "/exams", "请至少选择一门考试。");
        }
        var examIds = new HashSet<Long>();
        var topicIds = new TreeSet<Long>();
        var exams = new ArrayList<Exam>();
        long total = 0;
        for (int i = 0; i < input.exams().size(); i++) {
            ExamInput e = input.exams().get(i);
            String path = "/exams/" + i;
            if (!examIds.add(e.examId())) throw ApiException.invalid(path + "/examId", "考试 ID 不能重复。");
            var topics = new ArrayList<Topic>();
            for (int j = 0; j < e.topics().size(); j++) {
                TopicInput t = e.topics().get(j);
                if (!topicIds.add(t.topicId())) {
                    throw ApiException.invalid(path + "/topics/" + j + "/topicId", "知识点 ID 不能重复。");
                }
                if (Long.MAX_VALUE - total < t.minutes()) throw ApiException.invalid(path + "/topics", "总耗时过大。");
                total += t.minutes();
                topics.add(new Topic(t.topicId(), t.minutes(), t.gain()));
            }
            topics.sort(Comparator.comparingLong(Topic::id));
            exams.add(new Exam(e.examId(), e.currentScore(), e.passScore(), e.usualScore(),
                    e.credits(), e.finalWeightPercent().movePointLeft(2), topics));
        }
        if (topicIds.isEmpty()) throw ApiException.badRequest("NO_TOPICS", "/exams", "请先添加知识点。");
        exams.sort(Comparator.comparingLong(Exam::id));
        var solution = planner.solve(exams, input.budgetMinutes(), input.goal());
        var gains = new HashMap<Long, Integer>();
        for (var part : solution.allocations()) {
            gains.put(part.topicId(), part.gain());
            topicIds.remove(part.topicId());
        }
        var scores = new ArrayList<Score>();
        int gain = 0, passed = 0;
        BigDecimal weighted = BigDecimal.ZERO, credits = BigDecimal.ZERO;
        BigDecimal before = BigDecimal.ZERO, after = BigDecimal.ZERO;
        for (Exam e : exams) {
            int score = e.score();
            for (Topic t : e.topics()) {
                score = Math.min(100, score + gains.getOrDefault(t.id(), 0));
            }
            BigDecimal earned = e.earned(score);
            if (earned.signum() > 0) ++passed;
            credits = credits.add(e.credits());
            before = before.add(e.earned(e.score()));
            after = after.add(earned);
            weighted = weighted.add(e.weightedGain(score - e.score()));
            gain += score - e.score();
            scores.add(new Score(e.id(), e.score(), e.pass(), score, e.grade(e.score()), e.grade(score), earned));
        }
        return new Result(input.goal(), input.budgetMinutes(), total, solution.minutes(),
                input.budgetMinutes() - solution.minutes(), gain, passed, exams.size(),
                weighted, weighted.divide(credits, 4, RoundingMode.HALF_UP), credits, before, after, after.subtract(before),
                solution.topicIds(), List.copyOf(topicIds), solution.allocations(), scores);
    }
}
