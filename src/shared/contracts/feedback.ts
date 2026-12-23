import { z } from 'zod';
import {
  idSchema,
  scoreSchema,
  shortTextSchema,
  stringListSchema,
  timestampSchema,
} from './common';

export const FEEDBACK_KINDS = [
  'coding',
  'behavioral',
  'system-design',
  'phone-screen',
  'general',
] as const;
export const feedbackKindSchema = z.enum(FEEDBACK_KINDS);

/** Rubric scores per kind, stored in `interview_feedback.details` (JSON). */
export const feedbackDetailsSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('coding'),
    correctness: scoreSchema,
    complexity: scoreSchema,
    codeQuality: scoreSchema,
    communication: scoreSchema,
  }),
  z.strictObject({
    kind: z.literal('behavioral'),
    situation: scoreSchema,
    task: scoreSchema,
    action: scoreSchema,
    result: scoreSchema,
  }),
  z.strictObject({
    kind: z.literal('system-design'),
    requirements: scoreSchema,
    highLevelDesign: scoreSchema,
    scalability: scoreSchema,
    tradeoffs: scoreSchema,
  }),
  z.strictObject({
    kind: z.literal('phone-screen'),
    clarity: scoreSchema,
    fundamentals: scoreSchema,
  }),
  z.strictObject({ kind: z.literal('general') }),
]);

export const interviewFeedbackSchema = z.strictObject({
  id: idSchema,
  interviewSessionId: idSchema,
  kind: feedbackKindSchema,
  overallScore: scoreSchema.nullable(),
  summary: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  details: feedbackDetailsSchema,
  createdAt: timestampSchema,
});

/** `kind` is taken from `details.kind`, so the two can't disagree. */
export const createFeedbackInputSchema = z.strictObject({
  interviewSessionId: idSchema,
  overallScore: scoreSchema.nullable(),
  summary: shortTextSchema('Summary', 4_000),
  strengths: stringListSchema({ max: 20 }),
  improvements: stringListSchema({ max: 20 }),
  details: feedbackDetailsSchema,
});

export const listFeedbackInputSchema = z.strictObject({ interviewSessionId: idSchema });

export type FeedbackKind = z.infer<typeof feedbackKindSchema>;
export type FeedbackDetails = z.infer<typeof feedbackDetailsSchema>;
export type InterviewFeedback = z.infer<typeof interviewFeedbackSchema>;
export type CreateFeedbackInput = z.infer<typeof createFeedbackInputSchema>;
