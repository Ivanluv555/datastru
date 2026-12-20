package edu.swu.backend.module.catalog;

import static edu.swu.backend.module.catalog.Catalog.*;
import edu.swu.backend.module.common.ApiException;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
class CatalogRepository {
    private final JdbcTemplate db;
    private static final RowMapper<Exam> EXAM = (rs, i) -> new Exam(rs.getLong("id"), rs.getString("name"),
            LocalDate.parse(rs.getString("exam_date")), rs.getBigDecimal("credits"),
            rs.getBigDecimal("final_weight"));
    private static final RowMapper<Topic> TOPIC = (rs, i) -> new Topic(rs.getLong("id"), rs.getString("name"),
            rs.getLong("minutes"), rs.getInt("gain"));

    CatalogRepository(JdbcTemplate db) {
        this.db = db;
    }

    List<Exam> exams() {
        return db.query("SELECT * FROM exams ORDER BY exam_date, id", EXAM);
    }

    Exam exam(long id) {
        return db.query("SELECT * FROM exams WHERE id = ?", EXAM, id).stream().findFirst()
                .orElseThrow(ApiException::notFound);
    }

    boolean examNameTaken(String name, long exceptId) {
        return db.queryForObject("SELECT EXISTS(SELECT 1 FROM exams WHERE name = ? AND id <> ?)",
                Boolean.class, name, exceptId);
    }

    long insert(ExamInput e) {
        return db.queryForObject("""
                INSERT INTO exams(name, exam_date, credits, final_weight)
                VALUES (?, ?, ?, ?) RETURNING id
                """, Long.class, e.name(), e.examDate(), e.credits(), e.finalWeightPercent());
    }

    void update(long id, ExamInput e) {
        db.update("UPDATE exams SET name=?, exam_date=?, credits=?, final_weight=? WHERE id=?",
                e.name(), e.examDate(), e.credits(), e.finalWeightPercent(), id);
    }

    void deleteExam(long id) {
        if (db.update("DELETE FROM exams WHERE id=?", id) == 0) throw ApiException.notFound();
    }

    List<Topic> topics(long examId) {
        return db.query("SELECT * FROM topics WHERE exam_id=? ORDER BY id", TOPIC, examId);
    }

    Topic topic(long examId, long id) {
        return db.query("SELECT * FROM topics WHERE exam_id=? AND id=?", TOPIC, examId, id)
                .stream().findFirst().orElseThrow(ApiException::notFound);
    }

    boolean topicNameTaken(long examId, String name, long exceptId) {
        return db.queryForObject("SELECT EXISTS(SELECT 1 FROM topics WHERE exam_id=? AND name=? AND id<>?)",
                Boolean.class, examId, name, exceptId);
    }

    long insert(long examId, TopicInput t) {
        return db.queryForObject("INSERT INTO topics(exam_id, name, minutes, gain) VALUES (?, ?, ?, ?) RETURNING id",
                Long.class, examId, t.name(), t.minutes(), t.gain());
    }

    void update(long examId, long id, TopicInput t) {
        db.update("UPDATE topics SET name=?, minutes=?, gain=? WHERE exam_id=? AND id=?",
                t.name(), t.minutes(), t.gain(), examId, id);
    }

    void deleteTopic(long examId, long id) {
        if (db.update("DELETE FROM topics WHERE exam_id=? AND id=?", examId, id) == 0) throw ApiException.notFound();
    }
}
