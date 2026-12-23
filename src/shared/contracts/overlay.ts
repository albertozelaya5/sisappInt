import { z } from 'zod';

/**
 * Layout preferences for the compact practice view (timer + current prompt) planned for
 * mock interviews. Renderer-only: stored by the overlay Zustand store, not in SQLite.
 */
export const OVERLAY_POSITIONS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

export const overlayPreferencesSchema = z.strictObject({
  position: z.enum(OVERLAY_POSITIONS),
  opacity: z.number().min(0.6, 'Use at least 60%.').max(1, 'Use at most 100%.'),
  fontScale: z.number().min(0.85).max(1.25),
  showTimer: z.boolean(),
  compact: z.boolean(),
});

export type OverlayPreferences = z.infer<typeof overlayPreferencesSchema>;
export type OverlayPosition = (typeof OVERLAY_POSITIONS)[number];

export const DEFAULT_OVERLAY_PREFERENCES: OverlayPreferences = {
  position: 'bottom-right',
  opacity: 0.95,
  fontScale: 1,
  showTimer: true,
  compact: false,
};
