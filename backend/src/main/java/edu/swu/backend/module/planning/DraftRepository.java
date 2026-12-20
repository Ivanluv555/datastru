package edu.swu.backend.module.planning;

import static edu.swu.backend.module.planning.Planning.*;
import edu.swu.backend.core.algorithm.ReviewPlanner.Goal;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class DraftRepository {
    private final JdbcTemplate db;

    DraftRepository(JdbcTemplate db) {
        this.db = db;
    }

    Draft read() {
        List<DraftExam> exams = db.query("""
                SELECT id, selected, current_score, COALESCE(usual_score, 75) AS usual_score, pass_score
                FROM exams ORDER BY id
                """,
                (rs, i) -> new DraftExam(rs.getLong("id"), rs.getBoolean("selected"),
                        (Integer) rs.getObject("current_score"), rs.getBigDecimal("usual_score"), rs.getBigDecimal("pass_score")));
        return db.queryForObject("SELECT budget_minutes, goal FROM planning_settings WHERE id=1", (rs, i) -> {
            String goal = rs.getString("goal");
            long budget = rs.getLong("budget_minutes");
            return new Draft(rs.wasNull() ? null : budget, goal == null ? null : Goal.valueOf(goal), exams);
        });
    }

    void save(Draft draft) {
        db.update("UPDATE planning_settings SET budget_minutes=?, goal=? WHERE id=1",
                draft.budgetMinutes(), draft.goal() == null ? null : draft.goal().name());
        for (DraftExam exam : draft.exams()) {
            db.update("UPDATE exams SET selected=?, current_score=?, usual_score=?, pass_score=? WHERE id=?",
                    exam.selected(), exam.currentScore(), exam.usualScore(), exam.passScore(), exam.examId());
        }
    }
}
