import { z } from 'zod';

/**
 * Preferences for the Screen Analyzer's capture step (used once image input lands).
 * Every capture is user-initiated; these only control what is captured and how it is kept.
 */
export const CAPTURE_SOURCES = ['window', 'screen', 'region'] as const;
export const CAPTURE_FORMATS = ['png', 'jpeg'] as const;

export const screenCapturePreferencesSchema = z.strictObject({
  source: z.enum(CAPTURE_SOURCES),
  format: z.enum(CAPTURE_FORMATS),
  /** Only used for JPEG. */
  jpegQuality: z.number().int().min(50, 'Use at least 50.').max(100, 'Use at most 100.'),
  /** Larger images are scaled down before analysis. */
  maxWidth: z.number().int().min(640, 'Use at least 640 px.').max(3840, 'Use at most 3840 px.'),
  /** Show the captured image and ask before sending it to the assistant. */
  confirmBeforeSending: z.boolean(),
  /** Keep captured images in Interview History. */
  keepInHistory: z.boolean(),
});

export type ScreenCapturePreferences = z.infer<typeof screenCapturePreferencesSchema>;

export const DEFAULT_SCREEN_CAPTURE_PREFERENCES: ScreenCapturePreferences = {
  source: 'region',
  format: 'png',
  jpegQuality: 85,
  maxWidth: 1920,
  confirmBeforeSending: true,
  keepInHistory: false,
};
