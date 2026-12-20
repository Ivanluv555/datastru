package edu.swu.backend.module.catalog;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@DependsOnDatabaseInitialization
class ExamSchemaMigration implements InitializingBean {
    private final JdbcTemplate db;

    ExamSchemaMigration(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    public void afterPropertiesSet() {
        // CREATE TABLE IF NOT EXISTS 不会移除旧表的非空列，必须在首次写入前升级。
        if (Boolean.TRUE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM pragma_table_info('exams') WHERE name = 'mastery')", Boolean.class))) {
            db.execute("ALTER TABLE exams DROP COLUMN mastery");
        }
        if (Boolean.FALSE.equals(db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM pragma_table_info('exams') WHERE name = 'usual_score')", Boolean.class))) {
            db.execute("ALTER TABLE exams ADD COLUMN usual_score NUMERIC CHECK (usual_score BETWEEN 0 AND 100)");
        }
    }
}
