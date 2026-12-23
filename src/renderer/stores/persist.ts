import type { z } from 'zod';
import { createJSONStorage, type PersistOptions, type StateStorage } from 'zustand/middleware';

/** localStorage can be unavailable or throw; state then simply doesn't persist. */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      // Ignore: persisted UI state is a convenience.
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name);
    } catch {
      // Ignore.
    }
  },
};

/**
 * Shared persist config. Persisted data is validated with `schema` on load, so a value
 * written by an older version (or edited by hand) falls back to defaults instead of
 * breaking the app.
 */
export function persistWithSchema<State, Persisted>(
  name: string,
  schema: z.ZodType<Persisted>,
  partialize: (state: State) => Persisted,
): PersistOptions<State, Persisted> {
  return {
    name: `sisappInt:${name}`,
    version: 1,
    storage: createJSONStorage(() => safeStorage),
    partialize,
    merge: (persisted, current) => {
      const parsed = schema.safeParse(persisted);
      return parsed.success ? { ...current, ...parsed.data } : current;
    },
  };
}
