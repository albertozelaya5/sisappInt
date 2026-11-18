import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { ModuleId } from '@shared/contracts/modules';

/** localStorage can be unavailable or throw; UI preferences then simply don't persist. */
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
      // Ignore: preferences are a convenience.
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

/** Client-only UI state. Anything that comes from the main process belongs in TanStack Query. */
interface UiState {
  sidebarCollapsed: boolean;
  assistantOpen: boolean;
  /** The conversation the assistant panel shows for each module (absent = new chat). */
  activeSessionByModule: Partial<Record<ModuleId, string>>;
  /** Unsent composer text per module, so switching pages doesn't lose a draft. */
  composerByModule: Partial<Record<ModuleId, string>>;
  /** Incremented to ask the panel to focus its composer. */
  composerFocusRequest: number;

  toggleSidebar: () => void;
  setAssistantOpen: (open: boolean) => void;
  toggleAssistant: () => void;
  setActiveSession: (module: ModuleId, sessionId: string | null) => void;
  setComposerText: (module: ModuleId, text: string) => void;
  /** Opens the panel with a fresh conversation and the composer prefilled. */
  openAssistantWithDraft: (module: ModuleId, text: string) => void;
  /** Opens the panel on an existing conversation. */
  openAssistantSession: (module: ModuleId, sessionId: string) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      assistantOpen: false,
      activeSessionByModule: {},
      composerByModule: {},
      composerFocusRequest: 0,

      toggleSidebar: () => {
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
      },
      setAssistantOpen: (open) => {
        set({ assistantOpen: open });
      },
      toggleAssistant: () => {
        set((state) => ({ assistantOpen: !state.assistantOpen }));
      },
      setActiveSession: (module, sessionId) => {
        set((state) => {
          const next = { ...state.activeSessionByModule };
          if (sessionId) next[module] = sessionId;
          else Reflect.deleteProperty(next, module);
          return { activeSessionByModule: next };
        });
      },
      setComposerText: (module, text) => {
        set((state) => ({ composerByModule: { ...state.composerByModule, [module]: text } }));
      },
      openAssistantWithDraft: (module, text) => {
        set((state) => {
          const sessions = { ...state.activeSessionByModule };
          Reflect.deleteProperty(sessions, module);
          return {
            assistantOpen: true,
            activeSessionByModule: sessions,
            composerByModule: { ...state.composerByModule, [module]: text },
            composerFocusRequest: state.composerFocusRequest + 1,
          };
        });
      },
      openAssistantSession: (module, sessionId) => {
        set((state) => ({
          assistantOpen: true,
          activeSessionByModule: { ...state.activeSessionByModule, [module]: sessionId },
          composerFocusRequest: state.composerFocusRequest + 1,
        }));
      },
    }),
    {
      name: 'interview-copilot:ui',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({
        sidebarCollapsed,
        assistantOpen,
        activeSessionByModule,
        composerByModule,
      }) => ({
        sidebarCollapsed,
        assistantOpen,
        activeSessionByModule,
        composerByModule,
      }),
    },
  ),
);
