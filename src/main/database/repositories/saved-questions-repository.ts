import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DatabaseSync } from 'node:sqlite';
import {
  savedQuestionCompetencySchema,
  type CreateSavedQuestionInput,
  type SavedQuestion,
  type UpdateSavedQuestionInput,
} from '@shared/contracts/saved-questions';
import { NotFoundError } from '../errors';
import { bool, json, nowIso, text, type Row } from '../sql';

const zodTags = z.array(z.string());

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const tag of tags) {
    const value = tag.trim().toLowerCase();
    if (value) seen.add(value);
  }
  return [...seen];
}

/** Personal knowledge bank: saved questions and answers, notes, tags. */
export class SavedQuestionsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  list(
    filters: {
      competency?: string;
      tag?: string;
      favoriteOnly?: boolean;
      search?: string;
      limit?: number;
    } = {},
  ): SavedQuestion[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (filters.competency) {
      where.push('competency = ?');
      params.push(filters.competency);
    }
    if (filters.tag) {
      where.push("tags LIKE ? ESCAPE '\\'");
      params.push(likePattern(`"${filters.tag.toLowerCase()}"`));
    }
    if (filters.favoriteOnly) where.push('is_favorite = 1');
    if (filters.search) {
      where.push("(title LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')");
      const pattern = likePattern(filters.search);
      params.push(pattern, pattern);
    }
    params.push(filters.limit ?? 100);
    return this.#db
      .prepare(
        `SELECT * FROM saved_questions
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY is_favorite DESC, updated_at DESC LIMIT ?`,
      )
      .all(...params)
      .map((row) => this.#toQuestion(row));
  }

  get(id: string): SavedQuestion {
    const row = this.#db.prepare('SELECT * FROM saved_questions WHERE id = ?').get(id);
    if (!row) throw new NotFoundError('saved question');
    return this.#toQuestion(row);
  }

  create(input: CreateSavedQuestionInput): SavedQuestion {
    const id = randomUUID();
    const now = nowIso();
    this.#db
      .prepare(
        `INSERT INTO saved_questions (id, title, competency, tags, is_favorite, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.title,
        input.competency,
        JSON.stringify(normalizeTags(input.tags ?? [])),
        input.isFavorite ? 1 : 0,
        input.notes ?? '',
        now,
        now,
      );
    return this.get(id);
  }

  update(input: UpdateSavedQuestionInput): SavedQuestion {
    const entries: Record<string, string | number | undefined> = {
      title: input.title,
      competency: input.competency,
      notes: input.notes,
      is_favorite: input.isFavorite === undefined ? undefined : input.isFavorite ? 1 : 0,
      updated_at: nowIso(),
    };
    if (input.tags) entries.tags = JSON.stringify(normalizeTags(input.tags));
    const columns = Object.entries(entries).filter(([, value]) => value !== undefined);
    const present = columns.filter(
      (entry): entry is [string, string | number] => entry[1] !== undefined,
    );
    if (present.length > 0) {
      this.#db
        .prepare(
          `UPDATE saved_questions SET ${present.map(([key]) => `${key} = ?`).join(', ')} WHERE id = ?`,
        )
        .run(...present.map(([, value]) => value), input.id);
    }
    return this.get(input.id);
  }

  delete(id: string): boolean {
    return Number(this.#db.prepare('DELETE FROM saved_questions WHERE id = ?').run(id).changes) > 0;
  }

  #toQuestion(row: Row): SavedQuestion {
    return {
      id: text(row, 'id'),
      title: text(row, 'title'),
      competency: savedQuestionCompetencySchema.catch('general').parse(row.competency),
      tags: json(row, 'tags', zodTags, []),
      isFavorite: bool(row, 'is_favorite'),
      notes: text(row, 'notes'),
      createdAt: text(row, 'created_at'),
      updatedAt: text(row, 'updated_at'),
    };
  }
}
