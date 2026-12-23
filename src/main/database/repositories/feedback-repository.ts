import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  feedbackDetailsSchema,
  feedbackKindSchema,
  type CreateFeedbackInput,
  type InterviewFeedback,
} from '@shared/contracts/feedback';
import { NotFoundError } from '../errors';
import { json, nowIso, nullableInt, text, type Row } from '../sql';

const stringArray = z.array(z.string());

export class FeedbackRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  listForSession(interviewSessionId: string): InterviewFeedback[] {
    return this.#db
      .prepare(
        'SELECT * FROM interview_feedback WHERE interview_session_id = ? ORDER BY created_at ASC',
      )
      .all(interviewSessionId)
      .map((row) => this.#toFeedback(row));
  }

  get(id: string): InterviewFeedback {
    const row = this.#db.prepare('SELECT * FROM interview_feedback WHERE id = ?').get(id);
    if (!row) throw new NotFoundError('feedback');
    return this.#toFeedback(row);
  }

  /** A missing session surfaces as a foreign-key DatabaseError. */
  create(input: CreateFeedbackInput): InterviewFeedback {
    const id = randomUUID();
    this.#db
      .prepare(
        `INSERT INTO interview_feedback (id, interview_session_id, kind, overall_score, summary,
           strengths, improvements, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.interviewSessionId,
        input.details.kind,
        input.overallScore,
        input.summary,
        JSON.stringify(input.strengths),
        JSON.stringify(input.improvements),
        JSON.stringify(input.details),
        nowIso(),
      );
    return this.get(id);
  }

  delete(id: string): boolean {
    return (
      Number(this.#db.prepare('DELETE FROM interview_feedback WHERE id = ?').run(id).changes) > 0
    );
  }

  #toFeedback(row: Row): InterviewFeedback {
    return {
      id: text(row, 'id'),
      interviewSessionId: text(row, 'interview_session_id'),
      kind: feedbackKindSchema.catch('general').parse(row.kind),
      overallScore: nullableInt(row, 'overall_score'),
      summary: text(row, 'summary'),
      strengths: json(row, 'strengths', stringArray, []),
      improvements: json(row, 'improvements', stringArray, []),
      details: json(row, 'details', feedbackDetailsSchema, { kind: 'general' }),
      createdAt: text(row, 'created_at'),
    };
  }
}
