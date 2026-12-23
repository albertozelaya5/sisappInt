import type { DatabaseSync } from 'node:sqlite';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

/** Append-only. Never edit a migration that has shipped; add a new one instead. */
const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'create_settings',
    sql: `
      CREATE TABLE settings (
        key        TEXT PRIMARY KEY NOT NULL,
        value      TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;
    `,
  },
  {
    version: 2,
    name: 'create_sessions_and_messages',
    sql: `
      CREATE TABLE sessions (
        id         TEXT PRIMARY KEY NOT NULL,
        module     TEXT NOT NULL,
        title      TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE messages (
        id          TEXT PRIMARY KEY NOT NULL,
        session_id  TEXT NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
        role        TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content     TEXT NOT NULL,
        created_at  TEXT NOT NULL,
        provider_id TEXT,
        model       TEXT,
        duration_ms INTEGER
      ) STRICT;

      CREATE INDEX messages_session_idx ON messages (session_id, created_at);
      CREATE INDEX sessions_updated_idx ON sessions (updated_at DESC);
      CREATE INDEX sessions_module_idx ON sessions (module, updated_at DESC);
    `,
  },
  {
    version: 3,
    name: 'interview_domain',
    sql: `
      -- Assistant chats are "conversations"; "interview sessions" are practice sessions.
      ALTER TABLE sessions RENAME TO conversations;
      ALTER TABLE messages RENAME COLUMN session_id TO conversation_id;
      DROP INDEX messages_session_idx;
      DROP INDEX sessions_updated_idx;
      DROP INDEX sessions_module_idx;
      CREATE INDEX messages_conversation_idx ON messages (conversation_id, created_at);
      CREATE INDEX conversations_updated_idx ON conversations (updated_at DESC);
      CREATE INDEX conversations_module_idx ON conversations (module, updated_at DESC);

      -- Per-provider options. The selected provider is renderer state.
      CREATE TABLE ai_provider_configs (
        provider_id     TEXT PRIMARY KEY NOT NULL,
        model           TEXT,
        timeout_seconds INTEGER NOT NULL DEFAULT 180 CHECK (timeout_seconds BETWEEN 10 AND 600),
        enabled         INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        updated_at      TEXT NOT NULL
      ) STRICT;

      INSERT INTO ai_provider_configs (provider_id, model, updated_at)
        SELECT 'claude-code', json_extract(value, '$'), updated_at
        FROM settings WHERE key = 'claudeCodeModel' AND json_valid(value);
      DELETE FROM settings WHERE key IN ('claudeCodeModel', 'aiProviderId');

      CREATE TABLE coding_problems (
        id                TEXT PRIMARY KEY NOT NULL,
        title             TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
        difficulty        TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
        status            TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'attempted', 'solved')),
        language          TEXT NOT NULL,
        statement         TEXT NOT NULL,
        starter_code      TEXT NOT NULL DEFAULT '',
        solution          TEXT NOT NULL DEFAULT '',
        notes             TEXT NOT NULL DEFAULT '',
        source_url        TEXT,
        favorite          INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
        created_at        TEXT NOT NULL,
        updated_at        TEXT NOT NULL,
        last_attempted_at TEXT
      ) STRICT;
      CREATE UNIQUE INDEX coding_problems_title_uq ON coding_problems (title COLLATE NOCASE);
      CREATE INDEX coding_problems_status_idx ON coding_problems (status, updated_at DESC);
      CREATE INDEX coding_problems_difficulty_idx ON coding_problems (difficulty);

      -- Many topics per problem.
      CREATE TABLE coding_problem_topics (
        problem_id TEXT NOT NULL REFERENCES coding_problems (id) ON DELETE CASCADE,
        topic      TEXT NOT NULL CHECK (length(topic) BETWEEN 1 AND 40),
        PRIMARY KEY (problem_id, topic)
      ) STRICT, WITHOUT ROWID;
      CREATE INDEX coding_problem_topics_topic_idx ON coding_problem_topics (topic);

      CREATE TABLE interview_sessions (
        id                TEXT PRIMARY KEY NOT NULL,
        module            TEXT NOT NULL CHECK (module IN ('general', 'coding', 'screen-analyzer',
                                                          'behavioral', 'system-design', 'phone-screen')),
        title             TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
        status            TEXT NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'completed', 'abandoned')),
        coding_problem_id TEXT REFERENCES coding_problems (id) ON DELETE SET NULL,
        details           TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
        started_at        TEXT NOT NULL,
        ended_at          TEXT,
        created_at        TEXT NOT NULL,
        updated_at        TEXT NOT NULL,
        CHECK (ended_at IS NULL OR ended_at >= started_at)
      ) STRICT;
      CREATE INDEX interview_sessions_module_idx ON interview_sessions (module, started_at DESC);
      CREATE INDEX interview_sessions_started_idx ON interview_sessions (started_at DESC);
      CREATE INDEX interview_sessions_active_idx ON interview_sessions (status) WHERE status = 'active';
      CREATE INDEX interview_sessions_problem_idx ON interview_sessions (coding_problem_id);

      -- A practice session groups the conversations held during it.
      ALTER TABLE conversations ADD COLUMN interview_session_id TEXT
        REFERENCES interview_sessions (id) ON DELETE SET NULL;
      CREATE INDEX conversations_interview_idx ON conversations (interview_session_id);

      CREATE TABLE interview_feedback (
        id                   TEXT PRIMARY KEY NOT NULL,
        interview_session_id TEXT NOT NULL REFERENCES interview_sessions (id) ON DELETE CASCADE,
        kind                 TEXT NOT NULL CHECK (kind IN ('coding', 'behavioral', 'system-design',
                                                           'phone-screen', 'general')),
        overall_score        INTEGER CHECK (overall_score BETWEEN 1 AND 5),
        summary              TEXT NOT NULL,
        strengths            TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(strengths)),
        improvements         TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(improvements)),
        details              TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
        created_at           TEXT NOT NULL
      ) STRICT;
      CREATE INDEX interview_feedback_session_idx ON interview_feedback (interview_session_id, created_at);
    `,
  },
  {
    version: 4,
    name: 'ai_provider_api_keys',
    sql: `
      ALTER TABLE ai_provider_configs ADD COLUMN api_key TEXT;
      ALTER TABLE ai_provider_configs ADD COLUMN base_url TEXT;
    `,
  },
  {
    version: 5,
    name: 'saved_questions',
    sql: `
      CREATE TABLE saved_questions (
        id         TEXT PRIMARY KEY NOT NULL,
        title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 300),
        competency TEXT NOT NULL,
        tags       TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags)),
        is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
        notes      TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;
      CREATE INDEX saved_questions_competency_idx ON saved_questions (competency);
      CREATE INDEX saved_questions_favorite_idx ON saved_questions (is_favorite);
    `,
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.at(-1)?.version ?? 0;

function getSchemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get();
  const version = row?.user_version;
  return typeof version === 'number' ? version : 0;
}

export { getSchemaVersion };

/**
 * Runs pending migrations, each in its own transaction, tracked with `PRAGMA user_version`.
 * After each one, `foreign_key_check` must come back clean or the migration is rolled back.
 * @param targetVersion Stop at this version (tests use it to seed data at an older schema).
 */
export function runMigrations(db: DatabaseSync, targetVersion = LATEST_SCHEMA_VERSION): void {
  const current = getSchemaVersion(db);
  if (current > LATEST_SCHEMA_VERSION) {
    throw new Error(
      `The database was created by a newer version of sisappInt (schema ${String(current)}). Update the app.`,
    );
  }

  for (const migration of MIGRATIONS) {
    if (migration.version <= current || migration.version > targetVersion) continue;

    db.exec('BEGIN');
    try {
      db.exec(migration.sql);
      const violations = db.prepare('PRAGMA foreign_key_check').all();
      if (violations.length > 0) {
        throw new Error(`${String(violations.length)} foreign key violation(s) after migration`);
      }
      db.exec(`PRAGMA user_version = ${String(migration.version)}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(`Migration ${String(migration.version)} (${migration.name}) failed`, {
        cause: error,
      });
    }
  }
}
