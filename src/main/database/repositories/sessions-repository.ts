import { randomUUID } from 'node:crypto';
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { MODULE_IDS, moduleIdSchema, type ModuleId } from '@shared/contracts/modules';
import type {
  ChatMessage,
  SessionDetail,
  SessionSummary,
  UsageStats,
} from '@shared/contracts/sessions';

type Row = Record<string, SQLOutputValue>;

const PREVIEW_LENGTH = 140;
const TITLE_LENGTH = 72;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function text(row: Row, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}

function nullableText(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

function int(row: Row | undefined, key: string): number {
  const value = row?.[key];
  if (typeof value === 'bigint') return Number(value);
  return typeof value === 'number' ? Math.trunc(value) : 0;
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function truncate(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1).trimEnd()}…` : value;
}

/** Session title: the first line of the opening message, shortened. */
export function deriveSessionTitle(firstMessage: string): string {
  const firstLine = firstMessage.split('\n').find((line) => line.trim() !== '') ?? 'New session';
  return truncate(collapseWhitespace(firstLine.replace(/[#*`>]/g, '')), TITLE_LENGTH);
}

interface NewMessage {
  content: string;
  createdAt: string;
  providerId: string | null;
  model: string | null;
  durationMs: number | null;
}

export interface AppendExchangeInput {
  sessionId: string | undefined;
  module: ModuleId;
  user: NewMessage;
  assistant: NewMessage;
}

export class SessionsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  list(
    options: { module?: ModuleId | undefined; limit?: number | undefined } = {},
  ): SessionSummary[] {
    const limit = options.limit ?? 50;
    const sql = `
      SELECT s.id, s.module, s.title, s.created_at, s.updated_at,
             (SELECT COUNT(*) FROM messages m WHERE m.session_id = s.id) AS message_count,
             (SELECT content FROM messages m WHERE m.session_id = s.id
               ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_content
      FROM sessions s
      ${options.module ? 'WHERE s.module = ?' : ''}
      ORDER BY s.updated_at DESC
      LIMIT ?
    `;
    const statement = this.#db.prepare(sql);
    const rows = options.module ? statement.all(options.module, limit) : statement.all(limit);
    return rows.flatMap((row) => {
      const summary = this.#toSummary(row);
      return summary ? [summary] : [];
    });
  }

  get(id: string): SessionDetail | null {
    const summary = this.#summaryOf(id);
    if (!summary) return null;

    const messages = this.#db
      .prepare(
        `SELECT id, session_id, role, content, created_at, provider_id, model, duration_ms
         FROM messages WHERE session_id = ? ORDER BY created_at ASC, rowid ASC`,
      )
      .all(id)
      .map((message) => this.#toMessage(message));

    return { ...summary, messages };
  }

  /** Most recent messages of a session, oldest first, for building model context. */
  recentMessages(sessionId: string, limit: number): ChatMessage[] {
    return this.#db
      .prepare(
        `SELECT * FROM (
           SELECT id, session_id, role, content, created_at, provider_id, model, duration_ms, rowid AS r
           FROM messages WHERE session_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
         ) ORDER BY created_at ASC, r ASC`,
      )
      .all(sessionId, limit)
      .map((message) => this.#toMessage(message));
  }

  moduleOf(sessionId: string): ModuleId | null {
    const row = this.#db.prepare('SELECT module FROM sessions WHERE id = ?').get(sessionId);
    const parsed = moduleIdSchema.safeParse(row?.module);
    return parsed.success ? parsed.data : null;
  }

  delete(id: string): boolean {
    const result = this.#db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  /** Stores a user message and the assistant reply together, creating the session if needed. */
  appendExchange(input: AppendExchangeInput): {
    session: SessionSummary;
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  } {
    const sessionId = input.sessionId ?? randomUUID();
    const insertMessage = this.#db.prepare(
      `INSERT INTO messages (id, session_id, role, content, created_at, provider_id, model, duration_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const userMessage: ChatMessage = {
      id: randomUUID(),
      sessionId,
      role: 'user',
      ...input.user,
    };
    const assistantMessage: ChatMessage = {
      id: randomUUID(),
      sessionId,
      role: 'assistant',
      ...input.assistant,
    };

    this.#db.exec('BEGIN');
    try {
      if (input.sessionId === undefined) {
        this.#db
          .prepare(
            'INSERT INTO sessions (id, module, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          )
          .run(
            sessionId,
            input.module,
            deriveSessionTitle(input.user.content),
            input.user.createdAt,
            input.assistant.createdAt,
          );
      } else {
        this.#db
          .prepare('UPDATE sessions SET updated_at = ? WHERE id = ?')
          .run(input.assistant.createdAt, sessionId);
      }

      for (const message of [userMessage, assistantMessage]) {
        insertMessage.run(
          message.id,
          message.sessionId,
          message.role,
          message.content,
          message.createdAt,
          message.providerId,
          message.model,
          message.durationMs,
        );
      }
      this.#db.exec('COMMIT');
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }

    const summary = this.#summaryOf(sessionId);
    if (!summary) throw new Error(`Session ${sessionId} disappeared after insert`);
    return { session: summary, userMessage, assistantMessage };
  }

  stats(now = new Date()): UsageStats {
    const weekAgo = new Date(now.getTime() - WEEK_MS).toISOString();

    const totals = this.#db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM sessions) AS total_sessions,
           (SELECT COUNT(*) FROM sessions WHERE created_at >= ?) AS week_sessions,
           (SELECT COUNT(*) FROM messages) AS total_messages,
           (SELECT COUNT(*) FROM messages WHERE role = 'assistant') AS replies,
           (SELECT AVG(duration_ms) FROM messages
             WHERE role = 'assistant' AND duration_ms IS NOT NULL) AS avg_ms`,
      )
      .get(weekAgo);

    const sessionsByModule = Object.fromEntries(MODULE_IDS.map((id) => [id, 0])) as Record<
      ModuleId,
      number
    >;
    for (const row of this.#db
      .prepare('SELECT module, COUNT(*) AS count FROM sessions GROUP BY module')
      .all()) {
      const parsed = moduleIdSchema.safeParse(row.module);
      if (parsed.success) sessionsByModule[parsed.data] = int(row, 'count');
    }

    const averageMs = totals?.avg_ms;
    return {
      totalSessions: int(totals, 'total_sessions'),
      sessionsThisWeek: int(totals, 'week_sessions'),
      totalMessages: int(totals, 'total_messages'),
      assistantReplies: int(totals, 'replies'),
      averageResponseMs: typeof averageMs === 'number' ? Math.round(averageMs) : null,
      sessionsByModule,
    };
  }

  #summaryOf(id: string): SessionSummary | null {
    const row = this.#db
      .prepare(
        `SELECT s.id, s.module, s.title, s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM messages m WHERE m.session_id = s.id) AS message_count,
                (SELECT content FROM messages m WHERE m.session_id = s.id
                  ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_content
         FROM sessions s WHERE s.id = ?`,
      )
      .get(id);
    return row ? this.#toSummary(row) : null;
  }

  #toSummary(row: Row): SessionSummary | null {
    const module = moduleIdSchema.safeParse(row.module);
    if (!module.success) return null;
    return {
      id: text(row, 'id'),
      module: module.data,
      title: text(row, 'title'),
      messageCount: int(row, 'message_count'),
      lastMessagePreview: truncate(collapseWhitespace(text(row, 'last_content')), PREVIEW_LENGTH),
      createdAt: text(row, 'created_at'),
      updatedAt: text(row, 'updated_at'),
    };
  }

  #toMessage(row: Row): ChatMessage {
    const duration = row.duration_ms;
    return {
      id: text(row, 'id'),
      sessionId: text(row, 'session_id'),
      role: text(row, 'role') === 'assistant' ? 'assistant' : 'user',
      content: text(row, 'content'),
      createdAt: text(row, 'created_at'),
      providerId: nullableText(row, 'provider_id'),
      model: nullableText(row, 'model'),
      durationMs:
        typeof duration === 'number' || typeof duration === 'bigint' ? Number(duration) : null,
    };
  }
}
