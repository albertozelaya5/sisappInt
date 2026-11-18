import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSettings } from '@renderer/features/settings/settings-queries';
import { invoke } from '@renderer/lib/ipc-client';

export const providerKeys = { all: ['ai', 'providers'] as const };

export function useAiProviders() {
  return useQuery({
    queryKey: providerKeys.all,
    queryFn: () => invoke('ai:list-providers'),
    staleTime: 60_000,
  });
}

/** Re-runs detection (installed? signed in?) instead of using the cached status. */
export function useRecheckProviders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => invoke('ai:list-providers', { refresh: true }),
    onSuccess: (providers) => {
      queryClient.setQueryData(providerKeys.all, providers);
    },
  });
}

/** The provider selected in settings, with its live status and chosen model. */
export function useActiveProvider() {
  const settings = useSettings();
  const providers = useAiProviders();
  const provider = providers.data?.find((item) => item.id === settings.data?.aiProviderId);
  const modelId =
    provider?.id === 'claude-code' ? settings.data?.claudeCodeModel : provider?.models[0]?.id;
  const model = provider?.models.find((item) => item.id === modelId);

  return {
    provider,
    model,
    isPending: settings.isPending || providers.isPending,
    error: settings.error ?? providers.error,
    isReady: provider?.state === 'ready',
  };
}
