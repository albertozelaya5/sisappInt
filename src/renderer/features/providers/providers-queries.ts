import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import { useAiProviderStore } from '@renderer/stores/ai-provider-store';
import type { UpdateAiProviderConfigInput } from '@shared/contracts/ai';

export function useAiProviders() {
  return useQuery({
    queryKey: queryKeys.providers,
    queryFn: () => invoke('ai:list-providers'),
    staleTime: 60_000,
  });
}

/** Re-runs detection (installed? signed in?) instead of using the cached status. */
export function useRecheckProviders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => invoke('ai:list-providers', { refresh: true }),
    meta: { errorMessage: 'Could not check providers' },
    onSuccess: (providers) => {
      queryClient.setQueryData(queryKeys.providers, providers);
    },
  });
}

export function useUpdateProviderConfig() {
  return useMutation({
    mutationFn: (input: UpdateAiProviderConfigInput) => invoke('ai:update-config', input),
    meta: {
      invalidates: invalidationGroups.providers,
      successMessage: 'Provider settings saved',
      errorMessage: 'Provider settings not saved',
    },
  });
}

/**
 * The provider selected in the ai-provider store, combined with its live status and
 * stored config. Falls back to the first provider if the stored id no longer exists.
 */
export function useActiveProvider() {
  const selectedProviderId = useAiProviderStore((state) => state.selectedProviderId);
  const providers = useAiProviders();
  const provider =
    providers.data?.find((item) => item.id === selectedProviderId) ?? providers.data?.[0];
  const modelId = provider?.config.model ?? provider?.defaultModel;
  const model = provider?.models.find((item) => item.id === modelId);

  return {
    provider,
    model,
    isPending: providers.isPending,
    error: providers.error,
    isReady: provider?.state === 'ready' && provider.config.enabled,
  };
}

/**
 * Once per launch, keep a usable provider selected. A stored choice such as a cloud
 * provider with no API key would otherwise leave the assistant disconnected even though
 * a local provider (Claude Code, Echo) is ready.
 */
export function useEnsureUsableProvider(): void {
  const selectedProviderId = useAiProviderStore((state) => state.selectedProviderId);
  const selectProvider = useAiProviderStore((state) => state.selectProvider);
  const providers = useAiProviders();
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current || !providers.data || providers.data.length === 0) return;
    checkedRef.current = true;
    const selected = providers.data.find((item) => item.id === selectedProviderId);
    if (selected?.state === 'ready' && selected.config.enabled) return;
    const usable = providers.data.find((item) => item.state === 'ready' && item.config.enabled);
    if (usable) selectProvider(usable.id);
  }, [providers.data, selectedProviderId, selectProvider]);
}
