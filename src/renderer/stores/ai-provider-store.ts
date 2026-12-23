import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { providerIdSchema } from '@shared/contracts/ai';
import { persistWithSchema } from './persist';

export const DEFAULT_PROVIDER_ID = 'claude-code';

/**
 * Which AI provider answers. A client choice sent with every assistant request; the
 * provider list, status and per-provider config come from the main process.
 */
interface AiProviderState {
  selectedProviderId: string;
  selectProvider: (providerId: string) => void;
}

const persistedSchema = z.object({ selectedProviderId: providerIdSchema });

export const useAiProviderStore = create<AiProviderState>()(
  persist(
    (set) => ({
      selectedProviderId: DEFAULT_PROVIDER_ID,
      selectProvider: (providerId) => {
        set({ selectedProviderId: providerIdSchema.parse(providerId) });
      },
    }),
    persistWithSchema('ai-provider', persistedSchema, ({ selectedProviderId }) => ({
      selectedProviderId,
    })),
  ),
);
