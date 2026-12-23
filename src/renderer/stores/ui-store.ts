import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistWithSchema } from './persist';

/** Layout state: sidebar and assistant panel. */
interface UiState {
  sidebarCollapsed: boolean;
  assistantOpen: boolean;
  /** Incremented to ask the assistant panel to focus its composer. */
  composerFocusRequest: number;

  toggleSidebar: () => void;
  setAssistantOpen: (open: boolean) => void;
  toggleAssistant: () => void;
  /** Opens the assistant panel and focuses its composer. */
  focusAssistant: () => void;
}

const persistedSchema = z.object({ sidebarCollapsed: z.boolean(), assistantOpen: z.boolean() });

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      assistantOpen: false,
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
      focusAssistant: () => {
        set((state) => ({
          assistantOpen: true,
          composerFocusRequest: state.composerFocusRequest + 1,
        }));
      },
    }),
    persistWithSchema('ui', persistedSchema, ({ sidebarCollapsed, assistantOpen }) => ({
      sidebarCollapsed,
      assistantOpen,
    })),
  ),
);
