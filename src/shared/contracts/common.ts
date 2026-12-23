import { z } from 'zod';

/** Building blocks reused across domain schemas. */
export const idSchema = z.uuid();
export const timestampSchema = z.iso.datetime();
export const idInputSchema = z.strictObject({ id: idSchema });

/** 1–5 rubric score used by feedback and self-assessments. */
export const scoreSchema = z
  .number()
  .int()
  .min(1, 'Scores go from 1 to 5.')
  .max(5, 'Scores go from 1 to 5.');

export const shortTextSchema = (label: string, max = 200) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${String(max)} characters or fewer.`);

export const longTextSchema = (max = 20_000) =>
  z.string().max(max, `Keep it under ${max.toLocaleString('en-US')} characters.`);

/** Trimmed, de-duplicated list of short strings (bullet points, tags…). */
export const stringListSchema = (options: { max: number; itemMax?: number }) =>
  z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(options.itemMax ?? 300),
    )
    .max(options.max, `Use at most ${String(options.max)} items.`)
    .transform((items) => [...new Set(items)]);

export const limitSchema = z.number().int().min(1).max(200);

export const deleteResultSchema = z.strictObject({ deleted: z.boolean() });
