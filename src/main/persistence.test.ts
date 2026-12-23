import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CodingProblemFieldsInput } from '@shared/contracts/coding-problems';
import { createTestApp } from './test/test-harness';
import type { FakeProvider } from './test/fake-provider';

let app: ReturnType<typeof createTestApp>;

beforeEach(() => {
  app = createTestApp();
});

afterEach(() => {
  app.close();
});

const problem = (overrides: Partial<CodingProblemFieldsInput> = {}): CodingProblemFieldsInput => ({
  title: 'Two Sum',
  difficulty: 'easy',
  status: 'todo',
  language: 'typescript',
  statement: 'Return indices of the two numbers that add up to target.',
  starterCode: '',
  solution: '',
  notes: '',
  sourceUrl: '',
  favorite: false,
  topics: ['Hash Map', 'arrays', 'arrays'],
  ...overrides,
});

describe('settings', () => {
  it('returns defaults, saves partial updates and nested objects', async () => {
    const defaults = await app.call('settings:get');
    expect(defaults.theme).toBe('dark');

    const updated = await app.call('settings:update', {
      displayName: '  Ada  ',
      screenCapture: { ...defaults.screenCapture, format: 'jpeg', jpegQuality: 70 },
    });
    expect(updated.displayName).toBe('Ada');
    expect(updated.screenCapture.format).toBe('jpeg');
    expect((await app.call('settings:get')).screenCapture.jpegQuality).toBe(70);
  });

  it('rejects invalid values and unknown keys before touching the database', async () => {
    const bad = await app.invoke('settings:update', {
      screenCapture: { ...(await app.call('settings:get')).screenCapture, jpegQuality: 10 },
    });
    expect(bad.ok).toBe(false);
    // @ts-expect-error unknown key
    const unknown = await app.invoke('settings:update', { nope: true });
    expect(unknown.ok).toBe(false);
  });

  it('falls back to the default when a stored value is corrupt', async () => {
    app.db.prepare("INSERT INTO settings VALUES ('theme', '{broken', '')").run();
    expect((await app.call('settings:get')).theme).toBe('dark');
  });
});

describe('AI provider configs', () => {
  it('defaults, upserts and validates models', async () => {
    const [echo] = await app.call('ai:list-providers');
    expect(echo?.config).toMatchObject({ providerId: 'echo', model: null, timeoutSeconds: 180 });

    const saved = await app.call('ai:update-config', { providerId: 'echo', timeoutSeconds: 30 });
    expect(saved.timeoutSeconds).toBe(30);
    expect((await app.call('ai:list-providers'))[0]?.config.timeoutSeconds).toBe(30);

    const badModel = await app.invoke('ai:update-config', { providerId: 'echo', model: 'gpt' });
    expect(badModel.ok || badModel.error.code).toBe('VALIDATION_ERROR');
    const missing = await app.invoke('ai:update-config', { providerId: 'nope', enabled: false });
    expect(missing.ok || missing.error.code).toBe('NOT_FOUND');
  });
});

describe('coding problems', () => {
  it('creates, reads, updates and deletes with topics', async () => {
    const created = await app.call('problems:create', problem());
    expect(created.topics).toEqual(['arrays', 'hash map']);
    expect(created.sourceUrl).toBeNull();
    expect(created.lastAttemptedAt).toBeNull();

    expect((await app.call('problems:get', { id: created.id })).title).toBe('Two Sum');

    const updated = await app.call('problems:update', {
      id: created.id,
      status: 'solved',
      topics: ['two pointers'],
      favorite: true,
    });
    expect(updated.status).toBe('solved');
    expect(updated.topics).toEqual(['two pointers']);
    expect(updated.favorite).toBe(true);
    expect(updated.lastAttemptedAt).not.toBeNull();

    expect((await app.call('problems:delete', { id: created.id })).deleted).toBe(true);
    expect(app.db.prepare('SELECT COUNT(*) AS n FROM coding_problem_topics').get()?.n).toBe(0);
    const gone = await app.invoke('problems:get', { id: created.id });
    expect(gone.ok || gone.error.code).toBe('NOT_FOUND');
  });

  it('filters by status, difficulty, topic and search (wildcards escaped)', async () => {
    await app.call('problems:create', problem());
    await app.call(
      'problems:create',
      problem({ title: 'LRU Cache', difficulty: 'medium', topics: ['design'] }),
    );
    await app.call(
      'problems:create',
      problem({ title: '100% coverage', difficulty: 'hard', status: 'solved', topics: [] }),
    );

    expect((await app.call('problems:list', { difficulty: 'medium' })).map((p) => p.title)).toEqual(
      ['LRU Cache'],
    );
    expect((await app.call('problems:list', { topic: 'arrays' })).map((p) => p.title)).toEqual([
      'Two Sum',
    ]);
    expect((await app.call('problems:list', { status: 'solved' })).map((p) => p.title)).toEqual([
      '100% coverage',
    ]);
    expect((await app.call('problems:list', { search: '0%' })).map((p) => p.title)).toEqual([
      '100% coverage',
    ]);
  });

  it('reports a duplicate title as CONFLICT', async () => {
    await app.call('problems:create', problem());
    const duplicate = await app.invoke('problems:create', problem({ title: 'two sum' }));
    expect(duplicate.ok || duplicate.error.code).toBe('CONFLICT');
  });

  it('validates fields', async () => {
    const result = await app.invoke(
      'problems:create',
      problem({ title: '', sourceUrl: 'javascript:alert(1)' }),
    );
    expect(result.ok).toBe(false);
  });
});

describe('interview sessions and feedback', () => {
  it('runs one active session at a time and records how long it took', async () => {
    const first = await app.call('interviews:create', {
      module: 'behavioral',
      title: 'STAR practice',
    });
    expect(first.status).toBe('active');
    expect(first.details).toEqual({ kind: 'behavioral', answers: [] });

    const second = await app.call('interviews:create', { module: 'coding', title: 'Arrays' });
    expect((await app.call('interviews:get', { id: first.id })).status).toBe('completed');

    const ended = await app.call('interviews:update', { id: second.id, status: 'completed' });
    expect(ended.endedAt).not.toBeNull();
    expect(ended.durationSeconds).toBeGreaterThanOrEqual(0);

    const reopened = await app.call('interviews:update', { id: second.id, status: 'active' });
    expect(reopened.endedAt).toBeNull();
  });

  it('stores module-specific details and rejects mismatched ones', async () => {
    const session = await app.call('interviews:create', {
      module: 'system-design',
      title: 'URL shortener',
    });
    const updated = await app.call('interviews:update', {
      id: session.id,
      details: {
        kind: 'system-design',
        design: {
          prompt: 'Design a URL shortener',
          functionalRequirements: ['shorten', 'redirect', 'shorten'],
          nonFunctionalRequirements: ['p99 < 50ms'],
          estimates: { dailyActiveUsers: 1_000_000, peakRequestsPerSecond: 5_000, storageGb: 120 },
          components: [{ name: 'API', responsibility: 'Create and resolve links' }],
          tradeoffs: ['Hash vs counter ids'],
        },
      },
    });
    expect(
      updated.details.kind === 'system-design' && updated.details.design?.functionalRequirements,
    ).toEqual(['shorten', 'redirect']);

    const mismatch = await app.invoke('interviews:update', {
      id: session.id,
      details: { kind: 'behavioral', answers: [] },
    });
    expect(mismatch.ok || mismatch.error.code).toBe('VALIDATION_ERROR');
  });

  it('links problems, conversations and feedback, and cleans up on delete', async () => {
    const saved = await app.call('problems:create', problem());
    const session = await app.call('interviews:create', {
      module: 'coding',
      title: 'Two Sum mock',
      codingProblemId: saved.id,
    });
    expect((await app.call('problems:get', { id: saved.id })).sessionCount).toBe(1);

    const reply = await app.call('assistant:send', {
      module: 'coding',
      providerId: 'echo',
      interviewSessionId: session.id,
      content: 'My approach: one pass with a hash map.',
    });
    expect(reply.assistantMessage.content).toContain('Echo:');
    expect(reply.conversation.interviewSessionId).toBe(session.id);

    const feedback = await app.call('feedback:create', {
      interviewSessionId: session.id,
      overallScore: 4,
      summary: 'Clear approach, missed the empty input case.',
      strengths: ['Explained complexity'],
      improvements: ['Handle empty arrays'],
      details: { kind: 'coding', correctness: 4, complexity: 5, codeQuality: 4, communication: 3 },
    });
    expect(feedback.kind).toBe('coding');
    expect(await app.call('feedback:list', { interviewSessionId: session.id })).toHaveLength(1);

    const withCounts = await app.call('interviews:get', { id: session.id });
    expect(withCounts).toMatchObject({ conversationCount: 1, feedbackCount: 1 });

    // Deleting the problem keeps the session; deleting the session removes its feedback
    // and unlinks (but keeps) its conversations.
    await app.call('problems:delete', { id: saved.id });
    expect((await app.call('interviews:get', { id: session.id })).codingProblemId).toBeNull();
    await app.call('interviews:delete', { id: session.id });
    expect(app.db.prepare('SELECT COUNT(*) AS n FROM interview_feedback').get()?.n).toBe(0);
    const conversation = await app.call('conversations:get', { id: reply.conversation.id });
    expect(conversation.interviewSessionId).toBeNull();
  });

  it('reports feedback for a missing session as a validation error', async () => {
    const result = await app.invoke('feedback:create', {
      interviewSessionId: '33333333-3333-4333-8333-333333333333',
      overallScore: null,
      summary: 'x',
      strengths: [],
      improvements: [],
      details: { kind: 'general' },
    });
    expect(result.ok || result.error.code).toBe('VALIDATION_ERROR');
  });

  it('reviews a behavioral answer and stores the structured review', async () => {
    const session = await app.call('interviews:create', {
      module: 'behavioral',
      title: 'Conflict',
    });
    await app.call('interviews:update', {
      id: session.id,
      details: {
        kind: 'behavioral',
        answers: [
          {
            question: 'Tell me about a disagreement you resolved with a teammate.',
            competency: 'conflict',
            situation: 'We disagreed about the deadline.',
            task: 'Find a date both sides could commit to.',
            action: 'I collected the risk analysis and shared it, then we agreed on a later date.',
            result: 'The team met the new deadline and shipped on time.',
            durationSeconds: 240,
            scores: null,
          },
        ],
      },
    });

    const fake = app.services.aiProviders.get('fake');
    expect(fake).toBeDefined();
    (fake as FakeProvider | undefined)?.queue([
      JSON.stringify({
        situation: 4,
        task: 4,
        action: 5,
        result: 4,
        summary: 'Clear situation and measurable result.',
        missing: [],
        strongerVersion: 'I shared the risk analysis with the team before deciding.',
      }),
    ]);

    const reviewed = await app.call('interviews:review-answer', {
      interviewSessionId: session.id,
      answerIndex: 0,
      providerId: 'fake',
    });
    const answer = reviewed.details.kind === 'behavioral' ? reviewed.details.answers[0] : undefined;
    expect(answer).toBeDefined();
    expect(answer?.review?.scores?.action).toBe(5);
    expect(answer?.review?.scores?.situation).toBe(4);
    expect(answer?.review?.summary).toBe('Clear situation and measurable result.');
    expect(answer?.review?.providerId).toBe('fake');
    expect(answer?.review?.model).toBe('fake-1');
  });

  it('rejects answer reviews on non-behavioral sessions and out-of-range indexes', async () => {
    const session = await app.call('interviews:create', { module: 'coding', title: 'Reject' });
    const result = await app.invoke('interviews:review-answer', {
      interviewSessionId: session.id,
      answerIndex: 0,
      providerId: 'fake',
    });
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error.code).toBe('VALIDATION_ERROR');

    const behavioral = await app.call('interviews:create', { module: 'behavioral', title: 'OOR' });
    const oor = await app.invoke('interviews:review-answer', {
      interviewSessionId: behavioral.id,
      answerIndex: 9,
      providerId: 'fake',
    });
    expect(oor.ok).toBe(false);
    expect(oor.ok ? '' : oor.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('conversations', () => {
  it('continues, renames and deletes a conversation with its messages', async () => {
    const first = await app.call('assistant:send', {
      module: 'general',
      providerId: 'echo',
      content: 'Hello',
    });
    await app.call('assistant:send', {
      module: 'coding', // ignored: an existing conversation keeps its module
      providerId: 'echo',
      conversationId: first.conversation.id,
      content: 'Again',
    });

    const detail = await app.call('conversations:get', { id: first.conversation.id });
    expect(detail.module).toBe('general');
    expect(detail.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);

    expect(
      (await app.call('conversations:rename', { id: detail.id, title: 'Greetings' })).title,
    ).toBe('Greetings');
    expect(await app.call('conversations:list', { module: 'general' })).toHaveLength(1);

    await app.call('conversations:delete', { id: detail.id });
    expect(app.db.prepare('SELECT COUNT(*) AS n FROM messages').get()?.n).toBe(0);
  });

  it('refuses unknown or disabled providers', async () => {
    const unknown = await app.invoke('assistant:send', {
      module: 'general',
      providerId: 'nope',
      content: 'hi',
    });
    expect(unknown.ok || unknown.error.code).toBe('PROVIDER_ERROR');

    await app.call('ai:update-config', { providerId: 'echo', enabled: false });
    const disabled = await app.invoke('assistant:send', {
      module: 'general',
      providerId: 'echo',
      content: 'hi',
    });
    expect(disabled.ok || disabled.error.code).toBe('PROVIDER_ERROR');
    expect(await app.call('conversations:list')).toHaveLength(0);
  });
});

describe('saved questions', () => {
  it('rejects invalid payloads', async () => {
    const blankTitle = await app.invoke('saved-questions:create', {
      title: '   ',
      competency: 'behavioral',
    });
    expect(blankTitle.ok).toBe(false);

    const emptyPatch = await app.invoke('saved-questions:update', {
      id: '33333333-3333-4333-8333-333333333333',
    });
    expect(emptyPatch.ok).toBe(false);
  });

  it('creates, updates, searches and deletes with filters', async () => {
    const created = await app.call('saved-questions:create', {
      title: 'How did you handle a conflict with a teammate?',
      competency: 'behavioral',
      tags: ['conflict', 'TEAMWORK'],
      notes: 'Shared the feedback.',
    });
    expect(created.isFavorite).toBe(false);
    expect(created.tags).toEqual(['conflict', 'teamwork']);

    const updated = await app.call('saved-questions:update', {
      id: created.id,
      isFavorite: true,
      tags: ['conflict'],
    });
    expect(updated.isFavorite).toBe(true);
    expect(updated.tags).toEqual(['conflict']);

    await app.call('saved-questions:create', {
      title: 'Implement a rate limiter',
      competency: 'system-design',
    });

    expect((await app.call('saved-questions:list', { competency: 'behavioral' })).length).toBe(1);
    expect((await app.call('saved-questions:list', { favoriteOnly: true })).length).toBe(1);
    expect((await app.call('saved-questions:list', { search: 'conflict' })).length).toBe(1);
    expect((await app.call('saved-questions:list', { tag: 'teamwork' })).length).toBe(0);
    expect((await app.call('saved-questions:list')).length).toBe(2);

    expect((await app.call('saved-questions:delete', { id: created.id })).deleted).toBe(true);
    expect(app.db.prepare('SELECT COUNT(*) AS n FROM saved_questions').get()?.n).toBe(1);
  });
});
describe('stats', () => {
  it('aggregates across tables', async () => {
    await app.call('assistant:send', { module: 'coding', providerId: 'echo', content: 'Hi' });
    await app.call('problems:create', problem({ status: 'solved' }));
    const session = await app.call('interviews:create', { module: 'coding', title: 'Mock' });
    await app.call('interviews:update', { id: session.id, status: 'completed' });

    expect(await app.call('stats:get')).toMatchObject({
      totalConversations: 1,
      totalMessages: 2,
      practiceSessions: 1,
      completedPracticeSessions: 1,
      savedProblems: 1,
      solvedProblems: 1,
      conversationsByModule: { coding: 1, general: 0 },
    });
  });

  it('reports knowledge, common mistakes and strengths', async () => {
    await app.call('saved-questions:create', {
      title: 'Conflict question',
      competency: 'behavioral',
    });
    await app.call('saved-questions:create', {
      title: 'Rate limiter',
      competency: 'system-design',
    });
    const session = await app.call('interviews:create', {
      module: 'behavioral',
      title: 'Behavioral',
    });
    await app.call('feedback:create', {
      interviewSessionId: session.id,
      overallScore: null,
      summary: 'Mixed.',
      strengths: ['Clear structure', 'Good examples'],
      improvements: ['More metrics', 'More examples'],
      details: { kind: 'behavioral', situation: 4, task: 5, action: 4, result: 3 },
    });

    const stats = await app.call('stats:get');
    expect(stats.knowledgeCount).toBe(2);
    expect(stats.commonMistakes).toContain('More metrics');
    expect(stats.commonMistakes).toContain('More examples');
    expect(stats.strengths).toContain('Clear structure');
    expect(stats.strengths).toContain('Good examples');
  });
});
