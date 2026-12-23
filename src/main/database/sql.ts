import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { z } from 'zod';

/** A row as returned by `node:sqlite`. */
export type Row = Record<string, SQLOutputValue>;

export function text(row: Row | undefined, key: string): string {
  const value = row?.[key];
  return typeof value === 'string' ? value : '';
}

export function nullableText(row: Row | undefined, key: string): string | null {
  const value = row?.[key];
  return typeof value === 'string' ? value : null;
}

export function int(row: Row | undefined, key: string): number {
  const value = row?.[key];
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' ? Math.trunc(value) : 0;
}

export function nullableInt(row: Row | undefined, key: string): number | null {
  const value = row?.[key];
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' ? Math.trunc(value) : null;
}

export function bool(row: Row | undefined, key: string): boolean {
  return int(row, key) === 1;
}

/** Parses a JSON column with a schema; returns `fallback` for corrupt or outdated data. */
export function json<T>(row: Row | undefined, key: string, schema: z.ZodType<T>, fallback: T): T {
  const raw = row?.[key];
  if (typeof raw !== 'string') return fallback;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Runs `fn` in a write transaction (`BEGIN IMMEDIATE` takes the write lock up front, so
 * concurrent writers fail fast with SQLITE_BUSY instead of deadlocking mid-transaction).
 */
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // The failed statement may already have rolled the transaction back.
    }
    throw error;
  }
}

/** Builds `UPDATE table SET a = ?, b = ? WHERE id = ?` for the defined fields of a patch. */
export function buildUpdate(
  table: string,
  columns: Record<string, string | number | null | undefined>,
  id: string,
): { sql: string; params: (string | number | null)[] } | null {
  const entries = Object.entries(columns).filter(
    (entry): entry is [string, string | number | null] => entry[1] !== undefined,
  );
  if (entries.length === 0) return null;
  return {
    sql: `UPDATE ${table} SET ${entries.map(([column]) => `${column} = ?`).join(', ')} WHERE id = ?`,
    params: [...entries.map(([, value]) => value), id],
  };
}
