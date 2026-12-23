import { AI_COACHING_DEPTHS, AI_COACHING_LENGTHS } from './app-preferences';
import { z } from 'zod';
import { providerIdSchema } from './ai';
import { idSchema, limitSchema, timestampSchema } from './common';
import { moduleIdSchema } from './modules';

/** Assistant conversations (the chat transcripts shown in Interview History). */
export const messageRoleSchema = z.enum(['user', 'assistant']);

export const chatMessageSchema = z.strictObject({
  id: idSchema,
  conversationId: idSchema,
  role: messageRoleSchema,
  content: z.string(),
  createdAt: timestampSchema,
  providerId: z.string().nullable(),
  model: z.string().nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
});

export const conversationSummarySchema = z.strictObject({
  id: idSchema,
  module: moduleIdSchema,
  title: z.string(),
  /** Practice session this conversation happened in, if any. */
  interviewSessionId: idSchema.nullable(),
  messageCount: z.number().int().nonnegative(),
  lastMessagePreview: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const conversationDetailSchema = conversationSummarySchema.extend({
  messages: z.array(chatMessageSchema),
});

export const listConversationsInputSchema = z
  .strictObject({
    module: moduleIdSchema.optional(),
    interviewSessionId: idSchema.optional(),
    limit: limitSchema.optional(),
  })
  .optional();

export const renameConversationInputSchema = z.strictObject({
  id: idSchema,
  title: z.string().trim().min(1, 'Give it a title.').max(120),
});

export const sendMessageInputSchema = z.strictObject({
  conversationId: idSchema.optional(),
  interviewSessionId: idSchema.optional(),
  module: moduleIdSchema,
  providerId: providerIdSchema,
  content: z
    .string()
    .trim()
    .min(1, 'Write a message first.')
    .max(20_000, 'Messages are limited to 20,000 characters.'),
  /** Coaching preferences sent by the sender (from the app-preferences store). */
  coachDepth: z.enum(AI_COACHING_DEPTHS).optional(),
  coachLength: z.enum(AI_COACHING_LENGTHS).optional(),
});

export const sendMessageOutputSchema = z.strictObject({
  conversation: conversationSummarySchema,
  userMessage: chatMessageSchema,
  assistantMessage: chatMessageSchema,
});

export const usageStatsSchema = z.strictObject({
  totalConversations: z.number().int().nonnegative(),
  conversationsThisWeek: z.number().int().nonnegative(),
  totalMessages: z.number().int().nonnegative(),
  averageResponseMs: z.number().nonnegative().nullable(),
  conversationsByModule: z.record(moduleIdSchema, z.number().int().nonnegative()),
  practiceSessions: z.number().int().nonnegative(),
  completedPracticeSessions: z.number().int().nonnegative(),
  savedProblems: z.number().int().nonnegative(),
  solvedProblems: z.number().int().nonnegative(),
  /** Personal knowledge bank size (`saved_questions`). */
  knowledgeCount: z.number().int().nonnegative(),
  /** Most common practical difficulties reported in feedback (from `interview_feedback.improvements`). */
  commonMistakes: z.array(z.string()).max(5),
  /** Most common strengths (from `interview_feedback.strengths`). */
  strengths: z.array(z.string()).max(5),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ConversationSummary = z.infer<typeof conversationSummarySchema>;
export type ConversationDetail = z.infer<typeof conversationDetailSchema>;
export type ListConversationsInput = z.infer<typeof listConversationsInputSchema>;
export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;
export type SendMessageOutput = z.infer<typeof sendMessageOutputSchema>;
export type UsageStats = z.infer<typeof usageStatsSchema>;
