import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { getSchemaVersion, LATEST_SCHEMA_VERSION, runMigrations } from './migrations';

let db: DatabaseSync;

function open(): DatabaseSync {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

afterEach(() => {
  db.close();
});

const tables = (database: DatabaseSync) =>
  database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => row.name);

describe('migrations', () => {
  it('creates the full schema on a new database', () => {
    open();
    runMigrations(db);
    expect(getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    expect(tables(db)).toEqual([
      'ai_provider_configs',
      'coding_problem_topics',
      'coding_problems',
      'conversations',
      'interview_feedback',
      'interview_sessions',
      'messages',
      'saved_questions',
      'settings',
    ]);
  });

  it('is idempotent', () => {
    open();
    runMigrations(db);
    expect(() => {
      runMigrations(db);
    }).not.toThrow();
  });

  it('upgrades a version 2 database without losing data', () => {
    open();
    runMigrations(db, 2);
    const now = new Date().toISOString();
    const sessionId = '11111111-1111-4111-8111-111111111111';
    db.prepare('INSERT INTO settings VALUES (?, ?, ?)').run('claudeCodeModel', '"haiku"', now);
    db.prepare('INSERT INTO settings VALUES (?, ?, ?)').run('aiProviderId', '"echo"', now);
    db.prepare('INSERT INTO settings VALUES (?, ?, ?)').run('displayName', '"Ada"', now);
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?)').run(
      sessionId,
      'coding',
      'Old chat',
      now,
      now,
    );
    db.prepare(
      'INSERT INTO messages (id, session_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run('22222222-2222-4222-8222-222222222222', sessionId, 'user', 'hi', now);

    runMigrations(db);

    expect(db.prepare('SELECT title FROM conversations WHERE id = ?').get(sessionId)?.title).toBe(
      'Old chat',
    );
    expect(db.prepare('SELECT conversation_id FROM messages').get()?.conversation_id).toBe(
      sessionId,
    );
    expect(
      db.prepare('SELECT model FROM ai_provider_configs WHERE provider_id = ?').get('claude-code')
        ?.model,
    ).toBe('haiku');
    expect(
      db
        .prepare('SELECT key FROM settings ORDER BY key')
        .all()
        .map((row) => row.key),
    ).toEqual(['displayName']);
  });

  it('refuses a database from a newer app version', () => {
    open();
    db.exec(`PRAGMA user_version = ${String(LATEST_SCHEMA_VERSION + 1)}`);
    expect(() => {
      runMigrations(db);
    }).toThrow(/newer version/);
  });
});
