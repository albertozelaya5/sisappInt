import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { moduleIdSchema, type ModuleId } from '@shared/contracts/modules';
import { persistWithSchema } from './persist';

/**
 * What the user is working on right now: the running practice session, the conversation
 * open in the assistant per module, and unsent drafts. Only ids and drafts live here;
 * the records themselves come from SQLite through TanStack Query.
 */
interface InterviewSessionState {
  activeInterviewSessionId: string | null;
  activeConversationByModule: Partial<Record<ModuleId, string>>;
  composerByModule: Partial<Record<ModuleId, string>>;

  setActiveInterviewSession: (id: string | null) => void;
  setActiveConversation: (module: ModuleId, conversationId: string | null) => void;
  setComposerText: (module: ModuleId, text: string) => void;
  /** Starts a fresh conversation in `module` with the composer prefilled. */
  startDraft: (module: ModuleId, text: string) => void;
}

const persistedSchema = z.object({
  activeInterviewSessionId: z.uuid().nullable(),
  activeConversationByModule: z.partialRecord(moduleIdSchema, z.uuid()),
  composerByModule: z.partialRecord(moduleIdSchema, z.string().max(20_000)),
});

function without<T extends object>(record: T, key: keyof T): T {
  const next = { ...record };
  Reflect.deleteProperty(next, key);
  return next;
}

export const useInterviewSessionStore = create<InterviewSessionState>()(
  persist(
    (set) => ({
      activeInterviewSessionId: null,
      activeConversationByModule: {},
      composerByModule: {},

      setActiveInterviewSession: (id) => {
        set({ activeInterviewSessionId: id });
      },
      setActiveConversation: (module, conversationId) => {
        set((state) => ({
          activeConversationByModule: conversationId
            ? { ...state.activeConversationByModule, [module]: conversationId }
            : without(state.activeConversationByModule, module),
        }));
      },
      setComposerText: (module, text) => {
        set((state) => ({ composerByModule: { ...state.composerByModule, [module]: text } }));
      },
      startDraft: (module, text) => {
        set((state) => ({
          activeConversationByModule: without(state.activeConversationByModule, module),
          composerByModule: { ...state.composerByModule, [module]: text },
        }));
      },
    }),
    persistWithSchema(
      'interview-session',
      persistedSchema,
      ({ activeInterviewSessionId, activeConversationByModule, composerByModule }) => ({
        activeInterviewSessionId,
        activeConversationByModule,
        composerByModule,
      }),
    ),
  ),
);
