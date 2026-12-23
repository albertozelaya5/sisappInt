import { z } from 'zod';
import { providerIdSchema } from './ai';
import {
  idSchema,
  limitSchema,
  longTextSchema,
  scoreSchema,
  shortTextSchema,
  stringListSchema,
  timestampSchema,
} from './common';
import { programmingLanguageSchema } from './coding-problems';
import { moduleIdSchema, type ModuleId } from './modules';

export const INTERVIEW_STATUSES = ['active', 'completed', 'abandoned'] as const;
export const interviewStatusSchema = z.enum(INTERVIEW_STATUSES);

/** Behavioral practice competencies (user-facing labels in the UI). */
export const BEHAVIORAL_COMPETENCIES = [
  'leadership',
  'teamwork',
  'conflict',
  'problem-solving',
  'adaptability',
  'ownership',
  'communication',
  'decision-making',
  'other',
] as const;

/** Screen formats a phone screen can run with. */
export const PHONE_SCREEN_FORMATS = ['recruiter', 'technical', 'mixed'] as const;
export const phoneScreenFormatSchema = z.enum(PHONE_SCREEN_FORMATS);

/** Seniority levels a phone screen can target. */
export const PHONE_SCREEN_SENIORITIES = ['intern', 'junior', 'mid', 'senior'] as const;
export const phoneScreenSenioritySchema = z.enum(PHONE_SCREEN_SENIORITIES);

/** Target screen lengths, in minutes. */
export const PHONE_SCREEN_TARGET_MINUTES = [10, 15, 20, 30] as const;
export const phoneScreenTargetMinutesSchema = z
  .union([z.literal(10), z.literal(15), z.literal(20), z.literal(30)])
  .default(15);
export type PhoneScreenTargetMinutes = (typeof PHONE_SCREEN_TARGET_MINUTES)[number];

/** Phases of the system-design workflow. */
export const SYSTEM_DESIGN_PHASES = [
  'requirements',
  'estimates',
  'design',
  'deep-dive',
  'trade-offs',
] as const;
export const systemDesignPhaseSchema = z.enum(SYSTEM_DESIGN_PHASES);

/** Structural review of one STAR answer, stored on the answer itself. */
export const behavioralAnswerReviewSchema = z.strictObject({
  scores: z
    .strictObject({
      situation: scoreSchema,
      task: scoreSchema,
      action: scoreSchema,
      result: scoreSchema,
    })
    .nullable(),
  summary: z.string(),
  /** Points that would make the answer stronger (not invented facts). */
  missing: z.array(z.string()).max(20),
  strongerVersion: longTextSchema(8_000),
  providerId: z.string().nullable(),
  model: z.string().nullable(),
  reviewedAt: timestampSchema,
});
export type BehavioralAnswerReview = z.infer<typeof behavioralAnswerReviewSchema>;

/** One STAR answer, optionally self-scored (1–5) per part and AI-reviewed. */
export const behavioralAnswerSchema = z.strictObject({
  question: shortTextSchema('Question', 500),
  competency: z.enum(BEHAVIORAL_COMPETENCIES).catch('other'),
  situation: longTextSchema(4_000),
  task: longTextSchema(4_000),
  action: longTextSchema(4_000),
  result: longTextSchema(4_000),
  durationSeconds: z.number().int().min(0).max(3_600).nullable(),
  scores: z
    .strictObject({
      situation: scoreSchema,
      task: scoreSchema,
      action: scoreSchema,
      result: scoreSchema,
    })
    .nullable(),
  review: behavioralAnswerReviewSchema.nullable().default(null),
});

/** Structured notes of a system design mock. */
export const systemDesignSessionSchema = z.strictObject({
  prompt: shortTextSchema('Design prompt', 500),
  functionalRequirements: stringListSchema({ max: 30 }),
  nonFunctionalRequirements: stringListSchema({ max: 30 }),
  estimates: z.strictObject({
    dailyActiveUsers: z.number().int().nonnegative().nullable(),
    peakRequestsPerSecond: z.number().int().nonnegative().nullable(),
    storageGb: z.number().nonnegative().nullable(),
  }),
  components: z
    .array(
      z.strictObject({
        name: shortTextSchema('Component name', 80),
        responsibility: longTextSchema(1_000),
      }),
    )
    .max(40),
  tradeoffs: stringListSchema({ max: 30 }),
  /** Last phase the user stood in; used by the phase guide. */
  phase: systemDesignPhaseSchema.default('requirements'),
});

/** Module-specific data stored in `interview_sessions.details` (JSON). */
export const interviewDetailsSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('coding'),
    language: programmingLanguageSchema.nullable(),
    approachNotes: longTextSchema(10_000),
    /** The problem statement copied from the linked problem (or the user pasted). */
    statement: z.string().default(''),
    /** Solution or approach notes typed in the coding workspace. */
    code: z.string().default(''),
  }),
  z.strictObject({
    kind: z.literal('behavioral'),
    answers: z.array(behavioralAnswerSchema).max(30),
  }),
  z.strictObject({
    kind: z.literal('system-design'),
    design: systemDesignSessionSchema.nullable(),
  }),
  z.strictObject({
    kind: z.literal('phone-screen'),
    role: z.string().trim().max(120),
    company: z.string().trim().max(120),
    format: phoneScreenFormatSchema.default('mixed'),
    seniority: phoneScreenSenioritySchema.default('mid'),
    /** Target interview length in minutes. */
    targetMinutes: phoneScreenTargetMinutesSchema,
  }),
  z.strictObject({ kind: z.literal('notes'), notes: longTextSchema(10_000) }),
]);

export type InterviewDetails = z.infer<typeof interviewDetailsSchema>;

/** Which `details.kind` each module uses. */
export const DETAILS_KIND_BY_MODULE: Record<ModuleId, InterviewDetails['kind']> = {
  coding: 'coding',
  behavioral: 'behavioral',
  'system-design': 'system-design',
  'phone-screen': 'phone-screen',
  'screen-analyzer': 'notes',
  general: 'notes',
};

export function defaultInterviewDetails(module: ModuleId): InterviewDetails {
  switch (DETAILS_KIND_BY_MODULE[module]) {
    case 'coding':
      return { kind: 'coding', language: null, approachNotes: '', statement: '', code: '' };
    case 'behavioral':
      return { kind: 'behavioral', answers: [] };
    case 'system-design':
      return { kind: 'system-design', design: null };
    case 'phone-screen':
      return {
        kind: 'phone-screen',
        role: '',
        company: '',
        format: 'mixed',
        seniority: 'mid',
        targetMinutes: 15,
      };
    case 'notes':
      return { kind: 'notes', notes: '' };
  }
}

export const interviewSessionSchema = z.strictObject({
  id: idSchema,
  module: moduleIdSchema,
  title: z.string(),
  status: interviewStatusSchema,
  codingProblemId: idSchema.nullable(),
  details: interviewDetailsSchema,
  startedAt: timestampSchema,
  endedAt: timestampSchema.nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  conversationCount: z.number().int().nonnegative(),
  feedbackCount: z.number().int().nonnegative(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const reviewAnswerInputSchema = z.strictObject({
  interviewSessionId: idSchema,
  answerIndex: z.number().int().min(0).max(49),
  providerId: providerIdSchema,
});

export const createInterviewSessionInputSchema = z.strictObject({
  module: moduleIdSchema,
  title: shortTextSchema('Title', 120),
  codingProblemId: idSchema.nullable().optional(),
  details: interviewDetailsSchema.optional(),
});

export const updateInterviewSessionInputSchema = z
  .strictObject({
    id: idSchema,
    title: shortTextSchema('Title', 120).optional(),
    status: interviewStatusSchema.optional(),
    codingProblemId: idSchema.nullable().optional(),
    details: interviewDetailsSchema.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 1, 'Change at least one field.');

export const listInterviewSessionsInputSchema = z
  .strictObject({
    module: moduleIdSchema.optional(),
    status: interviewStatusSchema.optional(),
    limit: limitSchema.optional(),
  })
  .optional();

export type InterviewStatus = z.infer<typeof interviewStatusSchema>;
export type BehavioralAnswer = z.infer<typeof behavioralAnswerSchema>;
export type SystemDesignSession = z.infer<typeof systemDesignSessionSchema>;
export type InterviewSession = z.infer<typeof interviewSessionSchema>;
export type CreateInterviewSessionInput = z.infer<typeof createInterviewSessionInputSchema>;
export type UpdateInterviewSessionInput = z.infer<typeof updateInterviewSessionInputSchema>;
export type ListInterviewSessionsInput = z.infer<typeof listInterviewSessionsInputSchema>;
