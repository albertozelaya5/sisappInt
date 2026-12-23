import { z } from 'zod';

/**
 * Per-device display preferences. They only affect the renderer, so they live in the
 * app-preferences Zustand store (localStorage) rather than SQLite.
 */
export const CODE_FONT_SIZES = ['sm', 'md', 'lg'] as const;
export const LINE_NUMBER_MODES = ['auto', 'always', 'never'] as const;

/** How deep AI answers go: fundamentals, interview-ready or expert level. */
export const AI_COACHING_DEPTHS = ['beginner', 'interview', 'expert'] as const;
export type AiCoachingDepth = (typeof AI_COACHING_DEPTHS)[number];

/** How long AI answers should be: brief, standard or detailed. */
export const AI_COACHING_LENGTHS = ['brief', 'standard', 'detailed'] as const;
export type AiCoachingLength = (typeof AI_COACHING_LENGTHS)[number];

export const appPreferencesSchema = z.strictObject({
  codeFontSize: z.enum(CODE_FONT_SIZES),
  lineNumbers: z.enum(LINE_NUMBER_MODES),
  /** Enter sends and Shift+Enter adds a line; off = Ctrl+Enter sends. */
  sendWithEnter: z.boolean(),
  reduceMotion: z.boolean(),
  /** How deep AI answers go: fundamentals, interview-ready or expert level. */
  aiCoachingDepth: z.enum(AI_COACHING_DEPTHS),
  /** How long AI answers should be: brief, standard or detailed. */
  aiCoachingLength: z.enum(AI_COACHING_LENGTHS),
});

export type AppPreferences = z.infer<typeof appPreferencesSchema>;

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  codeFontSize: 'md',
  lineNumbers: 'auto',
  sendWithEnter: true,
  reduceMotion: false,
  aiCoachingDepth: 'interview',
  aiCoachingLength: 'standard',
};
