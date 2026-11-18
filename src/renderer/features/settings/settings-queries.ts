import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import type { UpdateSettingsInput } from '@shared/contracts/settings';

export const settingsKeys = {
  all: ['settings'] as const,
};

export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: () => invoke('settings:get'),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateSettingsInput) => invoke('settings:update', patch),
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsKeys.all, settings);
    },
  });
}
