CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    exam_date TEXT NOT NULL,
    credits NUMERIC NOT NULL CHECK (credits > 0),
    final_weight NUMERIC NOT NULL CHECK (final_weight BETWEEN 0 AND 100),
    selected INTEGER NOT NULL DEFAULT 0 CHECK (selected IN (0, 1)),
    current_score INTEGER CHECK (current_score BETWEEN 0 AND 100),
    usual_score NUMERIC DEFAULT 75 CHECK (usual_score BETWEEN 0 AND 100),
    pass_score NUMERIC NOT NULL DEFAULT 60 CHECK (pass_score BETWEEN 1 AND 100)
);

CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    minutes INTEGER NOT NULL CHECK (minutes > 0),
    gain INTEGER NOT NULL CHECK (gain BETWEEN 1 AND 100),
    UNIQUE (exam_id, name)
);

CREATE TABLE IF NOT EXISTS planning_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    budget_minutes INTEGER CHECK (budget_minutes >= 0),
    goal TEXT CHECK (goal IN ('A', 'B'))
);
INSERT OR IGNORE INTO planning_settings(id) VALUES (1);
