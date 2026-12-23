import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  difficultySchema,
  problemStatusSchema,
  programmingLanguageSchema,
  type CodingProblem,
  type CreateCodingProblemInput,
  type ListCodingProblemsInput,
  type UpdateCodingProblemInput,
} from '@shared/contracts/coding-problems';
import { NotFoundError } from '../errors';
import { bool, buildUpdate, int, nowIso, nullableText, text, transaction, type Row } from '../sql';

const SELECT_PROBLEM = `
  SELECT p.*,
    (SELECT group_concat(topic, char(31)) FROM
      (SELECT topic FROM coding_problem_topics t WHERE t.problem_id = p.id ORDER BY topic)) AS topic_list,
    (SELECT COUNT(*) FROM interview_sessions s WHERE s.coding_problem_id = p.id) AS session_count
  FROM coding_problems p`;

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export class CodingProblemsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  list(filters: NonNullable<ListCodingProblemsInput> = {}): CodingProblem[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (filters.status) {
      where.push('p.status = ?');
      params.push(filters.status);
    }
    if (filters.difficulty) {
      where.push('p.difficulty = ?');
      params.push(filters.difficulty);
    }
    if (filters.favoritesOnly) where.push('p.favorite = 1');
    if (filters.topic) {
      where.push(
        'EXISTS (SELECT 1 FROM coding_problem_topics t WHERE t.problem_id = p.id AND t.topic = ?)',
      );
      params.push(filters.topic);
    }
    if (filters.search) {
      where.push("(p.title LIKE ? ESCAPE '\\' OR p.statement LIKE ? ESCAPE '\\')");
      const pattern = likePattern(filters.search);
      params.push(pattern, pattern);
    }
    params.push(filters.limit ?? 100);

    return this.#db
      .prepare(
        `${SELECT_PROBLEM}
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY p.favorite DESC, p.updated_at DESC LIMIT ?`,
      )
      .all(...params)
      .map((row) => this.#toProblem(row));
  }

  get(id: string): CodingProblem {
    const row = this.#db.prepare(`${SELECT_PROBLEM} WHERE p.id = ?`).get(id);
    if (!row) throw new NotFoundError('problem');
    return this.#toProblem(row);
  }

  create(input: CreateCodingProblemInput): CodingProblem {
    const id = randomUUID();
    const now = nowIso();
    transaction(this.#db, () => {
      this.#db
        .prepare(
          `INSERT INTO coding_problems (id, title, difficulty, status, language, statement,
             starter_code, solution, notes, source_url, favorite, created_at, updated_at,
             last_attempted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.title,
          input.difficulty,
          input.status,
          input.language,
          input.statement,
          input.starterCode,
          input.solution,
          input.notes,
          input.sourceUrl,
          input.favorite ? 1 : 0,
          now,
          now,
          input.status === 'todo' ? null : now,
        );
      this.#replaceTopics(id, input.topics);
    });
    return this.get(id);
  }

  update(input: UpdateCodingProblemInput): CodingProblem {
    const { id, topics, ...fields } = input;
    const current = this.get(id);
    const now = nowIso();
    const startedAttempt =
      fields.status !== undefined && fields.status !== 'todo' && fields.status !== current.status;

    transaction(this.#db, () => {
      const update = buildUpdate(
        'coding_problems',
        {
          title: fields.title,
          difficulty: fields.difficulty,
          status: fields.status,
          language: fields.language,
          statement: fields.statement,
          starter_code: fields.starterCode,
          solution: fields.solution,
          notes: fields.notes,
          source_url: fields.sourceUrl,
          favorite: fields.favorite === undefined ? undefined : fields.favorite ? 1 : 0,
          last_attempted_at: startedAttempt ? now : undefined,
          updated_at: now,
        },
        id,
      );
      if (update) this.#db.prepare(update.sql).run(...update.params);
      if (topics) this.#replaceTopics(id, topics);
    });
    return this.get(id);
  }

  /** Topics go with it (CASCADE); practice sessions keep existing with `coding_problem_id = NULL`. */
  delete(id: string): boolean {
    return Number(this.#db.prepare('DELETE FROM coding_problems WHERE id = ?').run(id).changes) > 0;
  }

  #replaceTopics(problemId: string, topics: readonly string[]): void {
    this.#db.prepare('DELETE FROM coding_problem_topics WHERE problem_id = ?').run(problemId);
    const insert = this.#db.prepare(
      'INSERT INTO coding_problem_topics (problem_id, topic) VALUES (?, ?)',
    );
    for (const topic of topics) insert.run(problemId, topic);
  }

  #toProblem(row: Row): CodingProblem {
    const topicList = nullableText(row, 'topic_list');
    return {
      id: text(row, 'id'),
      title: text(row, 'title'),
      difficulty: difficultySchema.catch('medium').parse(row.difficulty),
      status: problemStatusSchema.catch('todo').parse(row.status),
      language: programmingLanguageSchema.catch('typescript').parse(row.language),
      statement: text(row, 'statement'),
      starterCode: text(row, 'starter_code'),
      solution: text(row, 'solution'),
      notes: text(row, 'notes'),
      sourceUrl: nullableText(row, 'source_url'),
      favorite: bool(row, 'favorite'),
      topics: topicList ? topicList.split(String.fromCharCode(31)) : [],
      sessionCount: int(row, 'session_count'),
      createdAt: text(row, 'created_at'),
      updatedAt: text(row, 'updated_at'),
      lastAttemptedAt: nullableText(row, 'last_attempted_at'),
    };
  }
}
