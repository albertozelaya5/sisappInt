import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from './migrations';

export interface DatabaseHandle {
  readonly db: DatabaseSync;
  readonly filePath: string;
  readonly sqliteVersion: string;
  close(): void;
}

/**
 * Opens the local SQLite database with Node's built-in driver (`node:sqlite`),
 * which ships inside Electron, so there is no native module to rebuild.
 */
export function openDatabase(filePath: string): DatabaseHandle {
  const db = new DatabaseSync(filePath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  runMigrations(db);

  const versionRow = db.prepare('SELECT sqlite_version() AS version').get();
  const sqliteVersion = typeof versionRow?.version === 'string' ? versionRow.version : 'unknown';

  return {
    db,
    filePath,
    sqliteVersion,
    close: () => {
      if (db.isOpen) db.close();
    },
  };
}
