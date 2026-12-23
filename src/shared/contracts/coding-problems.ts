import { z } from 'zod';
import { idSchema, limitSchema, longTextSchema, shortTextSchema, timestampSchema } from './common';

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export const PROBLEM_STATUSES = ['todo', 'attempted', 'solved'] as const;
export const PROGRAMMING_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'java',
  'cpp',
  'go',
  'csharp',
  'rust',
] as const;

export const difficultySchema = z.enum(DIFFICULTIES);
export const problemStatusSchema = z.enum(PROBLEM_STATUSES);
export const programmingLanguageSchema = z.enum(PROGRAMMING_LANGUAGES);

/** Topics are stored lowercase in `coding_problem_topics`, e.g. "two pointers". */
export const topicSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(40, 'Topics must be 40 characters or fewer.');

export const topicListSchema = z
  .array(topicSchema)
  .max(10, 'Use at most 10 topics.')
  .transform((topics) => [...new Set(topics)].sort());

const sourceUrlSchema = z
  .union([z.url({ protocol: /^https?$/, message: 'Use an http(s) link.' }), z.literal('')])
  .transform((value) => (value === '' ? null : value));

export const codingProblemSchema = z.strictObject({
  id: idSchema,
  title: z.string(),
  difficulty: difficultySchema,
  status: problemStatusSchema,
  language: programmingLanguageSchema,
  statement: z.string(),
  starterCode: z.string(),
  solution: z.string(),
  notes: z.string(),
  sourceUrl: z.string().nullable(),
  favorite: z.boolean(),
  topics: z.array(z.string()),
  /** Practice sessions that used this problem. */
  sessionCount: z.number().int().nonnegative(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  lastAttemptedAt: timestampSchema.nullable(),
});

/** Fields a user edits. Used by the create/update IPC payloads and the problem form. */
export const codingProblemFieldsSchema = z.strictObject({
  title: shortTextSchema('Title', 200),
  difficulty: difficultySchema,
  status: problemStatusSchema,
  language: programmingLanguageSchema,
  statement: longTextSchema().refine((value) => value.trim() !== '', 'Describe the problem.'),
  starterCode: longTextSchema(),
  solution: longTextSchema(),
  notes: longTextSchema(5_000),
  sourceUrl: sourceUrlSchema,
  favorite: z.boolean(),
  topics: topicListSchema,
});

export const createCodingProblemInputSchema = codingProblemFieldsSchema;

export const updateCodingProblemInputSchema = codingProblemFieldsSchema
  .partial()
  .extend({ id: idSchema })
  .refine((patch) => Object.keys(patch).length > 1, 'Change at least one field.');

export const listCodingProblemsInputSchema = z
  .strictObject({
    status: problemStatusSchema.optional(),
    difficulty: difficultySchema.optional(),
    topic: topicSchema.optional(),
    favoritesOnly: z.boolean().optional(),
    search: z.string().trim().max(100).optional(),
    limit: limitSchema.optional(),
  })
  .optional();

export type Difficulty = z.infer<typeof difficultySchema>;
export type ProblemStatus = z.infer<typeof problemStatusSchema>;
export type ProgrammingLanguage = z.infer<typeof programmingLanguageSchema>;
export type CodingProblem = z.infer<typeof codingProblemSchema>;
export type CodingProblemFieldsInput = z.input<typeof codingProblemFieldsSchema>;
export type CreateCodingProblemInput = z.output<typeof createCodingProblemInputSchema>;
export type UpdateCodingProblemInput = z.output<typeof updateCodingProblemInputSchema>;
export type ListCodingProblemsInput = z.output<typeof listCodingProblemsInputSchema>;
