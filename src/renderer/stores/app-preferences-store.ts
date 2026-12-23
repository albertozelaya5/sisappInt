import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  appPreferencesSchema,
  DEFAULT_APP_PREFERENCES,
  type AppPreferences,
} from '@shared/contracts/app-preferences';
import { persistWithSchema } from './persist';

/**
 * Renderer-only application settings (code font size, line numbers, send key…).
 * Settings that the main process needs (name, theme, capture) are in SQLite instead.
 */
interface AppPreferencesState extends AppPreferences {
  setPreferences: (preferences: AppPreferences) => void;
  resetPreferences: () => void;
}

export const useAppPreferencesStore = create<AppPreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_APP_PREFERENCES,
      setPreferences: (preferences) => {
        set(appPreferencesSchema.parse(preferences));
      },
      resetPreferences: () => {
        set(DEFAULT_APP_PREFERENCES);
      },
    }),
    persistWithSchema(
      'app-preferences',
      appPreferencesSchema,
      ({
        codeFontSize,
        lineNumbers,
        sendWithEnter,
        reduceMotion,
        aiCoachingDepth,
        aiCoachingLength,
      }) => ({
        codeFontSize,
        lineNumbers,
        sendWithEnter,
        reduceMotion,
        aiCoachingDepth,
        aiCoachingLength,
      }),
    ),
  ),
);

/** Current preferences as a plain object (stable for a form's default values). */
export function selectAppPreferences(state: AppPreferencesState): AppPreferences {
  const {
    codeFontSize,
    lineNumbers,
    sendWithEnter,
    reduceMotion,
    aiCoachingDepth,
    aiCoachingLength,
  } = state;
  return {
    codeFontSize,
    lineNumbers,
    sendWithEnter,
    reduceMotion,
    aiCoachingDepth,
    aiCoachingLength,
  };
}
