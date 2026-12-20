package edu.swu.backend.module.planning;

import static edu.swu.backend.module.planning.Planning.*;
import edu.swu.backend.module.common.ApiException;
import java.util.HashSet;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class DraftService {
    private final DraftRepository repository;

    DraftService(DraftRepository repository) {
        this.repository = repository;
    }

    public Draft read() { return repository.read(); }

    public Draft replace(Draft draft) {
        var submitted = new HashSet<Long>();
        for (int i = 0; i < draft.exams().size(); i++) {
            if (!submitted.add(draft.exams().get(i).examId())) {
                throw ApiException.invalid("/exams/" + i + "/examId", "考试 ID 不能重复。");
            }
        }
        var existing = repository.read().exams();
        if (existing.size() != submitted.size() || existing.stream().anyMatch(e -> !submitted.contains(e.examId()))) {
            throw ApiException.conflict("EXAM_SET_CHANGED", "/exams", "考试清单已变化，请刷新后重试。");
        }
        repository.save(draft);
        return repository.read();
    }
}
