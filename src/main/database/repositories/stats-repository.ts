import type { DatabaseSync } from 'node:sqlite';
import type { UsageStats } from '@shared/contracts/conversations';
import { MODULE_IDS, moduleIdSchema, type ModuleId } from '@shared/contracts/modules';
import { int } from '../sql';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Frequently used feedback entries (with counts) parsed from JSON columns. */
function commonEntries(rows: { items: string }[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    try {
      const parsed: unknown = JSON.parse(row.items);
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          if (trimmed) counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
        }
      }
    } catch {
      // Ignore corrupt JSON.
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([item]) => item);
}

/** Read-only aggregates for the dashboard; one round trip each. */
export class StatsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  get(now = new Date()): UsageStats {
    const weekAgo = new Date(now.getTime() - WEEK_MS).toISOString();
    const totals = this.#db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM conversations) AS conversations,
           (SELECT COUNT(*) FROM conversations WHERE created_at >= ?) AS week_conversations,
           (SELECT COUNT(*) FROM messages) AS messages,
           (SELECT AVG(duration_ms) FROM messages
              WHERE role = 'assistant' AND duration_ms IS NOT NULL) AS avg_ms,
           (SELECT COUNT(*) FROM interview_sessions) AS practice_sessions,
           (SELECT COUNT(*) FROM interview_sessions WHERE status = 'completed') AS completed_sessions,
           (SELECT COUNT(*) FROM coding_problems) AS problems,
           (SELECT COUNT(*) FROM coding_problems WHERE status = 'solved') AS solved_problems,
           (SELECT COUNT(*) FROM saved_questions) AS knowledge`,
      )
      .get(weekAgo);

    const conversationsByModule = Object.fromEntries(MODULE_IDS.map((id) => [id, 0])) as Record<
      ModuleId,
      number
    >;
    for (const row of this.#db
      .prepare('SELECT module, COUNT(*) AS count FROM conversations GROUP BY module')
      .all()) {
      const module = moduleIdSchema.safeParse(row.module);
      if (module.success) conversationsByModule[module.data] = int(row, 'count');
    }

    const averageMs = totals?.avg_ms;
    const mistMakesRows = this.#db.prepare('SELECT improvements FROM interview_feedback').all() as {
      improvements: string;
    }[];
    const strengthRows = this.#db.prepare('SELECT strengths FROM interview_feedback').all() as {
      strengths: string;
    }[];

    return {
      totalConversations: int(totals, 'conversations'),
      conversationsThisWeek: int(totals, 'week_conversations'),
      totalMessages: int(totals, 'messages'),
      averageResponseMs: typeof averageMs === 'number' ? Math.round(averageMs) : null,
      conversationsByModule,
      practiceSessions: int(totals, 'practice_sessions'),
      completedPracticeSessions: int(totals, 'completed_sessions'),
      savedProblems: int(totals, 'problems'),
      solvedProblems: int(totals, 'solved_problems'),
      knowledgeCount: int(totals, 'knowledge'),
      commonMistakes: commonEntries(
        mistMakesRows.map((row) => ({ items: row.improvements })),
        5,
      ),
      strengths: commonEntries(
        strengthRows.map((row) => ({ items: row.strengths })),
        5,
      ),
    };
  }
}
