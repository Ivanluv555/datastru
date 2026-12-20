package edu.swu.backend.module.catalog;

import static edu.swu.backend.module.catalog.Catalog.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/exams")
public class CatalogController {
    private static final long MAX_ID = 9007199254740991L;
    private final CatalogService service;

    CatalogController(CatalogService service) {
        this.service = service;
    }

    @GetMapping
    public List<Exam> listExams() { return service.exams(); }

    @PostMapping
    public ResponseEntity<Exam> createExam(@Valid @RequestBody ExamInput input) {
        var exam = service.saveExam(null, input);
        return ResponseEntity.created(URI.create("/api/v1/exams/" + exam.id())).body(exam);
    }

    @GetMapping("/{examId}")
    public Exam getExam(@PathVariable @Positive @Max(MAX_ID) long examId) {
        return service.exam(examId);
    }

    @PutMapping("/{examId}")
    public Exam replaceExam(@PathVariable @Positive @Max(MAX_ID) long examId, @Valid @RequestBody ExamInput input) {
        return service.saveExam(examId, input);
    }

    @DeleteMapping("/{examId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExam(@PathVariable @Positive @Max(MAX_ID) long examId) {
        service.deleteExam(examId);
    }

    @GetMapping("/{examId}/topics")
    public List<Topic> listTopics(@PathVariable @Positive @Max(MAX_ID) long examId) {
        return service.topics(examId);
    }

    @PostMapping("/{examId}/topics")
    public ResponseEntity<Topic> createTopic(@PathVariable @Positive @Max(MAX_ID) long examId,
                                              @Valid @RequestBody TopicInput input) {
        var topic = service.saveTopic(examId, null, input);
        return ResponseEntity.created(URI.create("/api/v1/exams/" + examId + "/topics/" + topic.id())).body(topic);
    }

    @GetMapping("/{examId}/topics/{topicId}")
    public Topic getTopic(@PathVariable @Positive @Max(MAX_ID) long examId,
                          @PathVariable @Positive @Max(MAX_ID) long topicId) {
        return service.topic(examId, topicId);
    }

    @PutMapping("/{examId}/topics/{topicId}")
    public Topic replaceTopic(@PathVariable @Positive @Max(MAX_ID) long examId,
                              @PathVariable @Positive @Max(MAX_ID) long topicId,
                              @Valid @RequestBody TopicInput input) {
        return service.saveTopic(examId, topicId, input);
    }

    @DeleteMapping("/{examId}/topics/{topicId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTopic(@PathVariable @Positive @Max(MAX_ID) long examId,
                            @PathVariable @Positive @Max(MAX_ID) long topicId) {
        service.deleteTopic(examId, topicId);
    }
}
