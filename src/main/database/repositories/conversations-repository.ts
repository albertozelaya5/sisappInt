import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
} from '@shared/contracts/conversations';
import { moduleIdSchema, type ModuleId } from '@shared/contracts/modules';
import { NotFoundError } from '../errors';
import { int, nowIso, nullableInt, nullableText, text, transaction, type Row } from '../sql';

const PREVIEW_LENGTH = 140;
const TITLE_LENGTH = 72;

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function truncate(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1).trimEnd()}…` : value;
}

/** Conversation title: the first line of the opening message, shortened. */
export function deriveConversationTitle(firstMessage: string): string {
  const firstLine = firstMessage.split('\n').find((line) => line.trim() !== '') ?? '';
  const title = truncate(collapseWhitespace(firstLine.replace(/[#*`>]/g, '')), TITLE_LENGTH);
  return title === '' ? 'New conversation' : title;
}

const SUMMARY_COLUMNS = `
  c.id, c.module, c.title, c.interview_session_id, c.created_at, c.updated_at,
  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
  (SELECT content FROM messages m WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_content`;

const MESSAGE_COLUMNS =
  'id, conversation_id, role, content, created_at, provider_id, model, duration_ms';

interface NewMessage {
  content: string;
  createdAt: string;
  providerId: string | null;
  model: string | null;
  durationMs: number | null;
}

export interface AppendExchangeInput {
  conversationId: string | undefined;
  interviewSessionId: string | undefined;
  module: ModuleId;
  user: NewMessage;
  assistant: NewMessage;
}

export interface ListConversationsOptions {
  module?: ModuleId | undefined;
  interviewSessionId?: string | undefined;
  limit?: number | undefined;
}

export class ConversationsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  list(options: ListConversationsOptions = {}): ConversationSummary[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (options.module) {
      where.push('c.module = ?');
      params.push(options.module);
    }
    if (options.interviewSessionId) {
      where.push('c.interview_session_id = ?');
      params.push(options.interviewSessionId);
    }
    params.push(options.limit ?? 50);

    return this.#db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} FROM conversations c
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY c.updated_at DESC LIMIT ?`,
      )
      .all(...params)
      .flatMap((row) => {
        const summary = this.#toSummary(row);
        return summary ? [summary] : [];
      });
  }

  get(id: string): ConversationDetail {
    const summary = this.#summaryOf(id);
    if (!summary) throw new NotFoundError('conversation');
    const messages = this.#db
      .prepare(
        `SELECT ${MESSAGE_COLUMNS} FROM messages WHERE conversation_id = ?
         ORDER BY created_at ASC, rowid ASC`,
      )
      .all(id)
      .map((row) => this.#toMessage(row));
    return { ...summary, messages };
  }

  /** Most recent messages, oldest first, for building model context. */
  recentMessages(conversationId: string, limit: number): ChatMessage[] {
    return this.#db
      .prepare(
        `SELECT * FROM (
           SELECT ${MESSAGE_COLUMNS}, rowid AS r FROM messages
           WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
         ) ORDER BY created_at ASC, r ASC`,
      )
      .all(conversationId, limit)
      .map((row) => this.#toMessage(row));
  }

  moduleOf(conversationId: string): ModuleId | null {
    const row = this.#db
      .prepare('SELECT module FROM conversations WHERE id = ?')
      .get(conversationId);
    const parsed = moduleIdSchema.safeParse(row?.module);
    return parsed.success ? parsed.data : null;
  }

  rename(id: string, title: string): ConversationSummary {
    const result = this.#db
      .prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?')
      .run(title, nowIso(), id);
    const summary = Number(result.changes) > 0 ? this.#summaryOf(id) : null;
    if (!summary) throw new NotFoundError('conversation');
    return summary;
  }

  /** Messages go with it (ON DELETE CASCADE). */
  delete(id: string): boolean {
    return Number(this.#db.prepare('DELETE FROM conversations WHERE id = ?').run(id).changes) > 0;
  }

  /** Stores a user message and the assistant reply together, creating the conversation if needed. */
  appendExchange(input: AppendExchangeInput): {
    conversation: ConversationSummary;
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  } {
    const conversationId = input.conversationId ?? randomUUID();
    const userMessage: ChatMessage = {
      id: randomUUID(),
      conversationId,
      role: 'user',
      ...input.user,
    };
    const assistantMessage: ChatMessage = {
      id: randomUUID(),
      conversationId,
      role: 'assistant',
      ...input.assistant,
    };

    transaction(this.#db, () => {
      if (input.conversationId === undefined) {
        this.#db
          .prepare(
            `INSERT INTO conversations (id, module, title, interview_session_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(
            conversationId,
            input.module,
            deriveConversationTitle(input.user.content),
            input.interviewSessionId ?? null,
            input.user.createdAt,
            input.assistant.createdAt,
          );
      } else {
        const updated = this.#db
          .prepare('UPDATE conversations SET updated_at = ? WHERE id = ?')
          .run(input.assistant.createdAt, conversationId);
        if (Number(updated.changes) === 0) throw new NotFoundError('conversation');
      }

      const insert = this.#db.prepare(
        `INSERT INTO messages (${MESSAGE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const message of [userMessage, assistantMessage]) {
        insert.run(
          message.id,
          message.conversationId,
          message.role,
          message.content,
          message.createdAt,
          message.providerId,
          message.model,
          message.durationMs,
        );
      }
    });

    const conversation = this.#summaryOf(conversationId);
    if (!conversation) throw new NotFoundError('conversation');
    return { conversation, userMessage, assistantMessage };
  }

  #summaryOf(id: string): ConversationSummary | null {
    const row = this.#db
      .prepare(`SELECT ${SUMMARY_COLUMNS} FROM conversations c WHERE c.id = ?`)
      .get(id);
    return row ? this.#toSummary(row) : null;
  }

  #toSummary(row: Row): ConversationSummary | null {
    const module = moduleIdSchema.safeParse(row.module);
    if (!module.success) return null;
    return {
      id: text(row, 'id'),
      module: module.data,
      title: text(row, 'title'),
      interviewSessionId: nullableText(row, 'interview_session_id'),
      messageCount: int(row, 'message_count'),
      lastMessagePreview: truncate(collapseWhitespace(text(row, 'last_content')), PREVIEW_LENGTH),
      createdAt: text(row, 'created_at'),
      updatedAt: text(row, 'updated_at'),
    };
  }

  #toMessage(row: Row): ChatMessage {
    return {
      id: text(row, 'id'),
      conversationId: text(row, 'conversation_id'),
      role: text(row, 'role') === 'assistant' ? 'assistant' : 'user',
      content: text(row, 'content'),
      createdAt: text(row, 'created_at'),
      providerId: nullableText(row, 'provider_id'),
      model: nullableText(row, 'model'),
      durationMs: nullableInt(row, 'duration_ms'),
    };
  }
}
