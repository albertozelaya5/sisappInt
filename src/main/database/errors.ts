/** Errors raised by repositories, mapped to IPC error codes in register-ipc. */

export class NotFoundError extends Error {
  constructor(entity: string) {
    super(`That ${entity} no longer exists.`);
    this.name = 'NotFoundError';
  }
}

export type DatabaseErrorKind = 'unique' | 'foreign-key' | 'check' | 'busy' | 'unknown';

/** A SQLite failure translated into something the UI can explain. */
export class DatabaseError extends Error {
  readonly kind: DatabaseErrorKind;

  constructor(kind: DatabaseErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseError';
    this.kind = kind;
  }
}

// SQLite result codes (https://sqlite.org/rescode.html).
const SQLITE_BUSY = 5;
const SQLITE_LOCKED = 6;
const SQLITE_CONSTRAINT = 19;
const SQLITE_CONSTRAINT_FOREIGNKEY = 787;
const SQLITE_CONSTRAINT_CHECK = 275;
const SQLITE_CONSTRAINT_UNIQUE = 2067;
const SQLITE_CONSTRAINT_PRIMARYKEY = 1555;

interface SqliteErrorLike {
  code?: unknown;
  errcode?: unknown;
  message?: unknown;
}

/** Returns a DatabaseError for `node:sqlite` errors, or null for anything else. */
export function toDatabaseError(error: unknown): DatabaseError | null {
  if (error instanceof DatabaseError) return error;
  if (typeof error !== 'object' || error === null) return null;
  const { code, errcode, message } = error as SqliteErrorLike;
  if (code !== 'ERR_SQLITE_ERROR') return null;

  const extended = typeof errcode === 'number' ? errcode : -1;
  const primary = extended & 0xff;
  const text = typeof message === 'string' ? message : '';

  if (primary === SQLITE_BUSY || primary === SQLITE_LOCKED) {
    return new DatabaseError('busy', 'The database is busy. Try again.', { cause: error });
  }
  if (
    extended === SQLITE_CONSTRAINT_UNIQUE ||
    extended === SQLITE_CONSTRAINT_PRIMARYKEY ||
    /UNIQUE constraint failed/i.test(text)
  ) {
    return new DatabaseError('unique', 'A record with the same value already exists.', {
      cause: error,
    });
  }
  if (extended === SQLITE_CONSTRAINT_FOREIGNKEY || /FOREIGN KEY constraint failed/i.test(text)) {
    return new DatabaseError('foreign-key', 'A related record does not exist.', { cause: error });
  }
  if (
    extended === SQLITE_CONSTRAINT_CHECK ||
    primary === SQLITE_CONSTRAINT ||
    /CHECK constraint failed/i.test(text)
  ) {
    return new DatabaseError('check', 'The data did not pass a database check.', { cause: error });
  }
  return new DatabaseError('unknown', 'A database error occurred.', { cause: error });
}
