import { z } from 'zod';
import { moduleIdSchema } from './modules';

export const messageRoleSchema = z.enum(['user', 'assistant']);

export const chatMessageSchema = z.strictObject({
  id: z.uuid(),
  sessionId: z.uuid(),
  role: messageRoleSchema,
  content: z.string(),
  createdAt: z.iso.datetime(),
  providerId: z.string().nullable(),
  model: z.string().nullable(),
  durationMs: z.number().int().nonnegative().nullable(),
});

export const sessionSummarySchema = z.strictObject({
  id: z.uuid(),
  module: moduleIdSchema,
  title: z.string(),
  messageCount: z.number().int().nonnegative(),
  lastMessagePreview: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const sessionDetailSchema = sessionSummarySchema.extend({
  messages: z.array(chatMessageSchema),
});

export const listSessionsInputSchema = z
  .strictObject({
    module: moduleIdSchema.optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();

export const sessionIdInputSchema = z.strictObject({ id: z.uuid() });

export const sendMessageInputSchema = z.strictObject({
  sessionId: z.uuid().optional(),
  module: moduleIdSchema,
  content: z
    .string()
    .trim()
    .min(1, 'Write a message first.')
    .max(20_000, 'Messages are limited to 20,000 characters.'),
});

export const sendMessageOutputSchema = z.strictObject({
  session: sessionSummarySchema,
  userMessage: chatMessageSchema,
  assistantMessage: chatMessageSchema,
});

export const usageStatsSchema = z.strictObject({
  totalSessions: z.number().int().nonnegative(),
  sessionsThisWeek: z.number().int().nonnegative(),
  totalMessages: z.number().int().nonnegative(),
  assistantReplies: z.number().int().nonnegative(),
  averageResponseMs: z.number().nonnegative().nullable(),
  sessionsByModule: z.record(moduleIdSchema, z.number().int().nonnegative()),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type SessionSummary = z.infer<typeof sessionSummarySchema>;
export type SessionDetail = z.infer<typeof sessionDetailSchema>;
export type ListSessionsInput = z.infer<typeof listSessionsInputSchema>;
export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;
export type SendMessageOutput = z.infer<typeof sendMessageOutputSchema>;
export type UsageStats = z.infer<typeof usageStatsSchema>;
