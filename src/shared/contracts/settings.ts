import { z } from 'zod';

export const THEMES = ['dark', 'light', 'system'] as const;
export const themeSchema = z.enum(THEMES);
export type Theme = z.infer<typeof themeSchema>;

/**
 * Claude Code models included in a Claude subscription. Models that need extra usage
 * credits (e.g. Opus on the Pro plan) are intentionally not offered.
 */
export const CLAUDE_CODE_MODELS = ['sonnet', 'haiku'] as const;
export const claudeCodeModelSchema = z.enum(CLAUDE_CODE_MODELS);
export type ClaudeCodeModel = z.infer<typeof claudeCodeModelSchema>;

export const appSettingsSchema = z.strictObject({
  displayName: z.string().trim().max(60, 'Use 60 characters or fewer.'),
  theme: themeSchema,
  aiProviderId: z.string().trim().min(1, 'Choose a provider.').max(64),
  claudeCodeModel: claudeCodeModelSchema,
});

export type AppSettings = z.infer<typeof appSettingsSchema>;
export type AppSettingKey = keyof AppSettings;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  displayName: '',
  theme: 'dark',
  aiProviderId: 'claude-code',
  claudeCodeModel: 'sonnet',
};

export const updateSettingsInputSchema = appSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Send at least one setting to update.');

export type UpdateSettingsInput = z.infer<typeof updateSettingsInputSchema>;
