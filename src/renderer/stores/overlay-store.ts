import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_OVERLAY_PREFERENCES,
  overlayPreferencesSchema,
  type OverlayPreferences,
} from '@shared/contracts/overlay';
import { persistWithSchema } from './persist';

/** Layout preferences for the compact practice view (timer + current prompt). */
interface OverlayState extends OverlayPreferences {
  setOverlayPreferences: (preferences: OverlayPreferences) => void;
  resetOverlayPreferences: () => void;
}

export const useOverlayStore = create<OverlayState>()(
  persist(
    (set) => ({
      ...DEFAULT_OVERLAY_PREFERENCES,
      setOverlayPreferences: (preferences) => {
        set(overlayPreferencesSchema.parse(preferences));
      },
      resetOverlayPreferences: () => {
        set(DEFAULT_OVERLAY_PREFERENCES);
      },
    }),
    persistWithSchema(
      'overlay',
      overlayPreferencesSchema,
      ({ position, opacity, fontScale, showTimer, compact }) => ({
        position,
        opacity,
        fontScale,
        showTimer,
        compact,
      }),
    ),
  ),
);

export function selectOverlayPreferences(state: OverlayState): OverlayPreferences {
  const { position, opacity, fontScale, showTimer, compact } = state;
  return { position, opacity, fontScale, showTimer, compact };
}
