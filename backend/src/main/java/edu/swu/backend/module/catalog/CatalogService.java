package edu.swu.backend.module.catalog;

import static edu.swu.backend.module.catalog.Catalog.*;
import edu.swu.backend.module.common.ApiException;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class CatalogService {
    private final CatalogRepository repository;

    CatalogService(CatalogRepository repository) {
        this.repository = repository;
    }

    public List<Exam> exams() { return repository.exams(); }
    public Exam exam(long id) { return repository.exam(id); }
    public void deleteExam(long id) { repository.deleteExam(id); }

    public Exam saveExam(Long id, ExamInput input) {
        try {
            java.time.LocalDate.parse(input.examDate());
        } catch (java.time.format.DateTimeParseException ex) {
            throw ApiException.invalid("/examDate", "请选择有效日历日期。");
        }
        if (id != null) repository.exam(id);
        if (repository.examNameTaken(input.name(), id == null ? 0 : id)) {
            throw ApiException.conflict("DUPLICATE_EXAM", "/name", "已有同名科目。");
        }
        if (id == null) id = repository.insert(input);
        else repository.update(id, input);
        return repository.exam(id);
    }

    public List<Topic> topics(long examId) {
        repository.exam(examId);
        return repository.topics(examId);
    }

    public Topic topic(long examId, long id) { return repository.topic(examId, id); }
    public void deleteTopic(long examId, long id) { repository.deleteTopic(examId, id); }

    public Topic saveTopic(long examId, Long id, TopicInput input) {
        if (id == null) repository.exam(examId);
        else repository.topic(examId, id);
        if (repository.topicNameTaken(examId, input.name(), id == null ? 0 : id)) {
            throw ApiException.conflict("DUPLICATE_TOPIC", "/name", "本科已有同名知识点。");
        }
        if (id == null) id = repository.insert(examId, input);
        else repository.update(examId, id, input);
        return repository.topic(examId, id);
    }
}
