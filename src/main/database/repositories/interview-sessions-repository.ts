import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  DETAILS_KIND_BY_MODULE,
  defaultInterviewDetails,
  interviewDetailsSchema,
  interviewStatusSchema,
  type CreateInterviewSessionInput,
  type InterviewSession,
  type ListInterviewSessionsInput,
  type UpdateInterviewSessionInput,
} from '@shared/contracts/interview-sessions';
import { moduleIdSchema } from '@shared/contracts/modules';
import { DatabaseError, NotFoundError } from '../errors';
import { buildUpdate, int, json, nowIso, nullableText, text, transaction, type Row } from '../sql';

const SELECT_SESSION = `
  SELECT s.*,
    (SELECT COUNT(*) FROM conversations c WHERE c.interview_session_id = s.id) AS conversation_count,
    (SELECT COUNT(*) FROM interview_feedback f WHERE f.interview_session_id = s.id) AS feedback_count
  FROM interview_sessions s`;

export class InterviewSessionsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  list(filters: NonNullable<ListInterviewSessionsInput> = {}): InterviewSession[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (filters.module) {
      where.push('s.module = ?');
      params.push(filters.module);
    }
    if (filters.status) {
      where.push('s.status = ?');
      params.push(filters.status);
    }
    params.push(filters.limit ?? 50);
    return this.#db
      .prepare(
        `${SELECT_SESSION} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY s.started_at DESC LIMIT ?`,
      )
      .all(...params)
      .map((row) => this.#toSession(row));
  }

  get(id: string): InterviewSession {
    const row = this.#db.prepare(`${SELECT_SESSION} WHERE s.id = ?`).get(id);
    if (!row) throw new NotFoundError('practice session');
    return this.#toSession(row);
  }

  /** Only one session runs at a time: starting a new one completes the previous. */
  create(input: CreateInterviewSessionInput): InterviewSession {
    const details = input.details ?? defaultInterviewDetails(input.module);
    this.#assertDetailsMatch(input.module, details.kind);
    const id = randomUUID();
    const now = nowIso();

    transaction(this.#db, () => {
      this.#db
        .prepare(
          `UPDATE interview_sessions SET status = 'completed', ended_at = ?, updated_at = ?
           WHERE status = 'active'`,
        )
        .run(now, now);
      this.#db
        .prepare(
          `INSERT INTO interview_sessions (id, module, title, status, coding_problem_id, details,
             started_at, created_at, updated_at)
           VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.module,
          input.title,
          input.codingProblemId ?? null,
          JSON.stringify(details),
          now,
          now,
          now,
        );
    });
    return this.get(id);
  }

  /** Moving out of `active` stamps `ended_at`; reopening clears it. */
  update(input: UpdateInterviewSessionInput): InterviewSession {
    const current = this.get(input.id);
    if (input.details) this.#assertDetailsMatch(current.module, input.details.kind);
    const now = nowIso();

    let endedAt: string | null | undefined;
    if (input.status && input.status !== current.status) {
      endedAt = input.status === 'active' ? null : now;
    }

    const update = buildUpdate(
      'interview_sessions',
      {
        title: input.title,
        status: input.status,
        coding_problem_id: input.codingProblemId,
        details: input.details ? JSON.stringify(input.details) : undefined,
        ended_at: endedAt,
        updated_at: now,
      },
      input.id,
    );
    if (update) this.#db.prepare(update.sql).run(...update.params);
    return this.get(input.id);
  }

  /** Feedback is deleted with it; its conversations stay, unlinked. */
  delete(id: string): boolean {
    return (
      Number(this.#db.prepare('DELETE FROM interview_sessions WHERE id = ?').run(id).changes) > 0
    );
  }

  exists(id: string): boolean {
    return this.#db.prepare('SELECT 1 FROM interview_sessions WHERE id = ?').get(id) !== undefined;
  }

  #assertDetailsMatch(module: string, kind: string): void {
    const parsed = moduleIdSchema.safeParse(module);
    if (!parsed.success || DETAILS_KIND_BY_MODULE[parsed.data] !== kind) {
      throw new DatabaseError('check', `“${kind}” details don't belong to a ${module} session.`);
    }
  }

  #toSession(row: Row): InterviewSession {
    const module = moduleIdSchema.catch('general').parse(row.module);
    const startedAt = text(row, 'started_at');
    const endedAt = nullableText(row, 'ended_at');
    return {
      id: text(row, 'id'),
      module,
      title: text(row, 'title'),
      status: interviewStatusSchema.catch('completed').parse(row.status),
      codingProblemId: nullableText(row, 'coding_problem_id'),
      details: json(row, 'details', interviewDetailsSchema, defaultInterviewDetails(module)),
      startedAt,
      endedAt,
      durationSeconds: endedAt
        ? Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000))
        : null,
      conversationCount: int(row, 'conversation_count'),
      feedbackCount: int(row, 'feedback_count'),
      createdAt: text(row, 'created_at'),
      updatedAt: text(row, 'updated_at'),
    };
  }
}
