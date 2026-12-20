package edu.swu.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = "spring.datasource.url=jdbc:sqlite::memory:")
@AutoConfigureMockMvc
@Transactional
class BackendApplicationTests {
    @Autowired MockMvc mvc;
    private static final String EXAMS = "/api/v1/exams";
    private static final String DRAFT = "/api/v1/planning-input";
    private static final String PLAN = "/api/v1/plans/calculate";
    private static final String EXAM = """
            {"name":"  网络 ","examDate":"2027-01-13","credits":3.5,"finalWeightPercent":70}
            """;
    private static final String TOPIC = """
            {"name":"图论","minutes":180,"gain":18}
            """;
    private static final String SNAPSHOT = """
            {"goal":"B","budgetMinutes":240,"exams":[
              {"examId":3,"currentScore":75,"credits":3,"finalWeightPercent":50,"usualScore":80,"passScore":60,"topics":[{"topicId":103,"minutes":240,"gain":30}]},
              {"examId":1,"currentScore":42,"credits":4,"finalWeightPercent":60,"usualScore":70,"passScore":60,"topics":[{"topicId":101,"minutes":180,"gain":18}]},
              {"examId":2,"currentScore":55,"credits":3.5,"finalWeightPercent":70,"usualScore":65,"passScore":60,"topics":[{"topicId":102,"minutes":60,"gain":5}]}]}
            """;

    @Test
    void examAndTopicLifecycle() throws Exception {
        mvc.perform(post(EXAMS).contentType("application/json").content(EXAM))
                .andExpect(status().isCreated()).andExpect(header().string("Location", EXAMS + "/1"))
                .andExpect(jsonPath("$.name").value("网络")).andExpect(jsonPath("$.credits").value(3.5));
        mvc.perform(post(EXAMS).contentType("application/json").content(EXAM.strip().replace("  网络 ", "网络")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("DUPLICATE_EXAM"));
        mvc.perform(post(EXAMS).contentType("application/json").content(EXAM.replace("网络", "数据库").replace("01-13", "01-11")))
                .andExpect(status().isCreated());
        mvc.perform(get(EXAMS)).andExpect(jsonPath("$[0].id").value(2));
        String topics = EXAMS + "/1/topics";
        mvc.perform(post(topics).contentType("application/json").content(TOPIC))
                .andExpect(status().isCreated()).andExpect(header().string("Location", topics + "/1"));
        mvc.perform(post(topics).contentType("application/json").content(TOPIC))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("DUPLICATE_TOPIC"));
        mvc.perform(put(EXAMS + "/1").contentType("application/json").content(EXAM.replace("网络", "数据结构")))
                .andExpect(status().isOk());
        mvc.perform(get(EXAMS + "/1")).andExpect(jsonPath("$.name").value("数据结构"));
        mvc.perform(put(topics + "/1").contentType("application/json").content(TOPIC.replace("180", "30")))
                .andExpect(jsonPath("$.minutes").value(30));
        mvc.perform(get(topics)).andExpect(jsonPath("$[0].id").value(1));
        mvc.perform(delete(EXAMS + "/2/topics/1")).andExpect(status().isNotFound());
        mvc.perform(get(topics + "/1")).andExpect(status().isOk());
        mvc.perform(delete(topics + "/1")).andExpect(status().isNoContent());
        mvc.perform(post(topics).contentType("application/json").content(TOPIC)).andExpect(status().isCreated());
        mvc.perform(delete(EXAMS + "/1")).andExpect(status().isNoContent());
        mvc.perform(get(topics + "/2")).andExpect(status().isNotFound());
        mvc.perform(get(DRAFT)).andExpect(jsonPath("$.exams.length()").value(1));
    }

    @Test
    void nullableDraftAndStaleSelection() throws Exception {
        mvc.perform(post(EXAMS).contentType("application/json").content(EXAM)).andExpect(status().isCreated());
        String draft = """
                {"budgetMinutes":null,"goal":null,"exams":[{"examId":1,"selected":false,"usualScore":75,"currentScore":null,"passScore":60}]}
                """;
        mvc.perform(get(DRAFT)).andExpect(content().json(draft));
        mvc.perform(put(DRAFT).contentType("application/json").content(draft)).andExpect(status().isOk());
        mvc.perform(put(DRAFT).contentType("application/json").content(draft.replace(":75", ":null")))
                .andExpect(jsonPath("$.exams[0].usualScore").value(75));
        String complete = draft.replace("null", "0").replace("\"goal\":0", "\"goal\":\"B\"").replace(":75", ":0");
        mvc.perform(put(DRAFT).contentType("application/json").content(complete)).andExpect(content().json(complete));
        mvc.perform(put(DRAFT).contentType("application/json").content(draft.replace("\"examId\":1", "\"examId\":2")))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EXAM_SET_CHANGED"));
        mvc.perform(get(DRAFT)).andExpect(content().json(complete));
    }

    @Test
    void strictInputAndProblemDetails() throws Exception {
        for (String payload : new String[]{EXAM.replace("70", "101"), EXAM.replace("01-13", "02-30"),
                EXAM.replace("\"2027-01-13\"", "[2027,1,13]"), EXAM.replace("2027-01-13", "2027-01-13T00:00:00"),
                EXAM.replace("3.5", "\"3.5\""), EXAM.replace("{", "{\"extra\":1,")}) {
            mvc.perform(post(EXAMS).contentType("application/json").content(payload))
                    .andExpect(status().isBadRequest()).andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                    .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
        }
        mvc.perform(get(EXAMS + "/0")).andExpect(status().isBadRequest());
        mvc.perform(post(PLAN).contentType("application/json").content(SNAPSHOT.replace("103", "101")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].pointer").value("/exams/1/topics/0/topicId"));
        mvc.perform(post(PLAN).contentType("application/json").content(SNAPSHOT.replace("75", "101")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].pointer").value("/exams/0/currentScore"));
    }

    @Test
    void independentCalculationAndReplanning() throws Exception {
        String shortPlan = SNAPSHOT.replace("budgetMinutes\":240", "budgetMinutes\":180");
        mvc.perform(post(PLAN).contentType("application/json").content(SNAPSHOT))
                .andExpect(status().isOk()).andExpect(jsonPath("$.weightedGain").value(55.45))
                .andExpect(jsonPath("$.earnedCredits").value(10.5));
        mvc.perform(post(PLAN).contentType("application/json").content(shortPlan.replace("B", "A")))
                .andExpect(jsonPath("$.weightedGain").value(43.2)).andExpect(jsonPath("$.earnedCredits").value(7))
                .andExpect(jsonPath("$.averageGain").value(4.1143))
                .andExpect(jsonPath("$.allocations[0].minutes").value(180));
        mvc.perform(post(PLAN).contentType("application/json").content(shortPlan))
                .andExpect(jsonPath("$.weightedGain").value(41.05)).andExpect(jsonPath("$.addedCredits").value(7.5))
                .andExpect(jsonPath("$.allocations[0].minutes").value(120))
                .andExpect(jsonPath("$.scores[0].estimatedGrade").value(60.4))
                .andExpect(jsonPath("$.scores[0].estimatedScore").value(54));
        mvc.perform(post(PLAN).contentType("application/json").content(SNAPSHOT.replace("budgetMinutes\":240", "budgetMinutes\":0")))
                .andExpect(jsonPath("$.recommendedTopicIds").isEmpty()).andExpect(jsonPath("$.deferredTopicIds.length()").value(3))
                .andExpect(jsonPath("$.allocations").isEmpty()).andExpect(jsonPath("$.earnedCredits").value(3));
        for (String invalid : new String[]{"\"usualScore\":null", "\"usualScore\":101", "\"credits\":0", "\"finalWeightPercent\":101"}) {
            String key = invalid.split(":")[0];
            mvc.perform(post(PLAN).contentType("application/json").content(SNAPSHOT.replaceFirst(key + ":[0-9.]+", invalid)))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(get(DRAFT)).andExpect(jsonPath("$.exams").isEmpty());
    }

    @Test
    void creditsBreakEqualPassCountsAndZeroWeightCannotImproveGrades() throws Exception {
        String payload = """
                {"goal":"B","budgetMinutes":1,"exams":[
                  {"examId":1,"credits":4,"usualScore":60,"currentScore":59,"passScore":60,
                   "finalWeightPercent":0.001,"topics":[{"topicId":1,"minutes":1,"gain":1}]},
                  {"examId":2,"credits":3.5,"usualScore":90,"currentScore":59,"passScore":60,
                   "finalWeightPercent":100,"topics":[{"topicId":2,"minutes":1,"gain":10}]},
                  {"examId":3,"credits":5,"usualScore":59.5,"currentScore":0,"passScore":60,
                   "finalWeightPercent":0,"topics":[{"topicId":3,"minutes":1,"gain":100}]}]}
                """;
        mvc.perform(post(PLAN).contentType("application/json").content(payload))
                .andExpect(status().isOk()).andExpect(jsonPath("$.currentCredits").value(0))
                .andExpect(jsonPath("$.earnedCredits").value(4))
                .andExpect(jsonPath("$.scores[0].currentGrade").value(59.99999))
                .andExpect(jsonPath("$.scores[0].estimatedGrade").value(60))
                .andExpect(jsonPath("$.recommendedTopicIds[0]").value(1));
        mvc.perform(post(PLAN).contentType("application/json").content(payload.replace("B", "A")))
                .andExpect(jsonPath("$.earnedCredits").value(3.5))
                .andExpect(jsonPath("$.weightedGain").value(35))
                .andExpect(jsonPath("$.recommendedTopicIds[0]").value(2));
    }

    @Test
    void partialReviewReachesPassLineWithoutCountingFullGain() throws Exception {
        String input = """
                {"goal":"B","budgetMinutes":20,"exams":[{"examId":1,"currentScore":40,"credits":2,"finalWeightPercent":100,"usualScore":0,"passScore":60,
                "topics":[{"topicId":7,"minutes":30,"gain":30}]}]}
                """;
        mvc.perform(post(PLAN).contentType("application/json").content(input))
                .andExpect(status().isOk()).andExpect(content().json("""
                {"totalMinutes":30,"usedMinutes":20,"remainingMinutes":0,"totalGain":20,"passedCount":1,
                 "allocations":[{"topicId":7,"minutes":20,"gain":20}],"recommendedTopicIds":[7],
                 "deferredTopicIds":[],"scores":[{"examId":1,"estimatedScore":60}]}
                """));
    }
}
