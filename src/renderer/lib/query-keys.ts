import type { ListCodingProblemsInput } from '@shared/contracts/coding-problems';
import type { ListSavedQuestionsInput } from '@shared/contracts/saved-questions';
import type { ListConversationsInput } from '@shared/contracts/conversations';
import type { ListInterviewSessionsInput } from '@shared/contracts/interview-sessions';

/**
 * Every query key in one place. Each domain has an `all` root so a mutation can
 * invalidate the whole domain (lists + details) with one key.
 */
export const queryKeys = {
  appInfo: ['app-info'] as const,
  settings: ['settings'] as const,
  providers: ['providers'] as const,
  stats: ['stats'] as const,
  voiceConfig: ['voice-config'] as const,
  voiceReadiness: ['voice-readiness'] as const,

  savedQuestions: {
    all: ['saved-questions'] as const,
    list: (params: ListSavedQuestionsInput = {}) => ['saved-questions', 'list', params] as const,
    detail: (id: string) => ['saved-questions', 'detail', id] as const,
  },

  conversations: {
    all: ['conversations'] as const,
    list: (params: ListConversationsInput = {}) => ['conversations', 'list', params] as const,
    detail: (id: string) => ['conversations', 'detail', id] as const,
  },
  interviews: {
    all: ['interviews'] as const,
    list: (params: ListInterviewSessionsInput = {}) => ['interviews', 'list', params] as const,
    detail: (id: string) => ['interviews', 'detail', id] as const,
  },
  problems: {
    all: ['problems'] as const,
    list: (params: ListCodingProblemsInput = {}) => ['problems', 'list', params] as const,
    detail: (id: string) => ['problems', 'detail', id] as const,
  },
  feedback: {
    all: ['feedback'] as const,
    bySession: (interviewSessionId: string) => ['feedback', interviewSessionId] as const,
  },
};

/**
 * What each kind of change makes stale. Counts cross tables (a problem shows its
 * session count, a session its conversation count), hence the overlaps.
 */
export const invalidationGroups = {
  conversations: [queryKeys.conversations.all, queryKeys.interviews.all, queryKeys.stats],
  interviews: [
    queryKeys.interviews.all,
    queryKeys.conversations.all,
    queryKeys.problems.all,
    queryKeys.feedback.all,
    queryKeys.stats,
  ],
  problems: [queryKeys.problems.all, queryKeys.interviews.all, queryKeys.stats],
  savedQuestions: [queryKeys.savedQuestions.all],
  feedback: [queryKeys.feedback.all, queryKeys.interviews.all],
  settings: [queryKeys.settings],
  providers: [queryKeys.providers],
} as const;
