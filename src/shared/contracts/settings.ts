import { z } from 'zod';
import {
  DEFAULT_SCREEN_CAPTURE_PREFERENCES,
  screenCapturePreferencesSchema,
} from './screen-capture';

export const THEMES = ['dark', 'light', 'system'] as const;
export const themeSchema = z.enum(THEMES);
export type Theme = z.infer<typeof themeSchema>;

/**
 * User settings persisted in SQLite (key/value, one row per top-level key).
 * The selected AI provider is client state (ai-provider store); provider options live in
 * the `ai_provider_configs` table.
 */
export const appSettingsSchema = z.strictObject({
  displayName: z.string().trim().max(60, 'Use 60 characters or fewer.'),
  theme: themeSchema,
  screenCapture: screenCapturePreferencesSchema,
});

export type AppSettings = z.infer<typeof appSettingsSchema>;
export type AppSettingKey = keyof AppSettings;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  displayName: '',
  theme: 'dark',
  screenCapture: DEFAULT_SCREEN_CAPTURE_PREFERENCES,
};

export const updateSettingsInputSchema = appSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Send at least one setting to update.');

export type UpdateSettingsInput = z.infer<typeof updateSettingsInputSchema>;
