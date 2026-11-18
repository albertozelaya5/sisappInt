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
];

function getSchemaVersion(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get();
  const version = row?.user_version;
  return typeof version === 'number' ? version : 0;
}

/** Runs pending migrations, each in its own transaction, tracked with `PRAGMA user_version`. */
export function runMigrations(db: DatabaseSync): void {
  const current = getSchemaVersion(db);

  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;

    db.exec('BEGIN');
    try {
      db.exec(migration.sql);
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
