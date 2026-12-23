import { z } from 'zod';
import {
  idSchema,
  longTextSchema,
  shortTextSchema,
  stringListSchema,
  timestampSchema,
} from './common';

/** Compete­ncies the knowledge bank can tag: the practice modules + general. */
export const SAVED_QUESTION_COMPETENCIES = [
  'coding',
  'behavioral',
  'system-design',
  'phone-screen',
  'general',
] as const;
export const savedQuestionCompetencySchema = z.enum(SAVED_QUESTION_COMPETENCIES);

export const savedQuestionSchema = z.strictObject({
  id: idSchema,
  title: shortTextSchema('Title', 300),
  competency: savedQuestionCompetencySchema,
  tags: stringListSchema({ max: 10, itemMax: 40 }),
  isFavorite: z.boolean(),
  notes: longTextSchema(5_000),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type SavedQuestion = z.infer<typeof savedQuestionSchema>;
export type CreateSavedQuestionInput = z.output<typeof createSavedQuestionInputSchema>;
export type UpdateSavedQuestionInput = z.output<typeof updateSavedQuestionInputSchema>;
export type ListSavedQuestionsInput = z.output<typeof listSavedQuestionsInputSchema>;

export const listSavedQuestionsInputSchema = z
  .strictObject({
    competency: savedQuestionCompetencySchema.optional(),
    tag: z.string().trim().max(40).optional(),
    favoriteOnly: z.boolean().optional(),
    search: z.string().trim().max(100).optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();

export const createSavedQuestionInputSchema = z.strictObject({
  title: shortTextSchema('Title', 300),
  competency: savedQuestionCompetencySchema,
  tags: stringListSchema({ max: 10, itemMax: 40 }).optional(),
  notes: longTextSchema(5_000).optional(),
  isFavorite: z.boolean().optional(),
});

export const updateSavedQuestionInputSchema = z
  .strictObject({
    id: idSchema,
    title: shortTextSchema('Title', 300).optional(),
    competency: savedQuestionCompetencySchema.optional(),
    tags: stringListSchema({ max: 10, itemMax: 40 }).optional(),
    notes: longTextSchema(5_000).optional(),
    isFavorite: z.boolean().optional(),
  })
  .refine((patch) => Object.keys(patch).length > 1, 'Change at least one field.');
