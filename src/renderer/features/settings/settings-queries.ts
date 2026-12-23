import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import type { AppSettings, UpdateSettingsInput } from '@shared/contracts/settings';

export function useSettings() {
  return useQuery({ queryKey: queryKeys.settings, queryFn: () => invoke('settings:get') });
}

/**
 * Optimistic: the change shows immediately (e.g. theme) and is rolled back if the main
 * process rejects it.
 */
export function useUpdateSettings(options: { successMessage?: string } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateSettingsInput) => invoke('settings:update', patch),
    meta: {
      invalidates: invalidationGroups.settings,
      errorMessage: 'Settings not saved',
      ...(options.successMessage ? { successMessage: options.successMessage } : {}),
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.settings });
      const previous = queryClient.getQueryData<AppSettings>(queryKeys.settings);
      if (previous)
        queryClient.setQueryData<AppSettings>(queryKeys.settings, { ...previous, ...patch });
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.settings, context.previous);
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKeys.settings, settings);
    },
  });
}
