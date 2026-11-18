import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import type { ModuleId } from '@shared/contracts/modules';

export const sessionKeys = {
  all: ['sessions'] as const,
  list: (params: { module?: ModuleId | undefined; limit?: number | undefined }) =>
    [...sessionKeys.all, 'list', params] as const,
  detail: (id: string) => [...sessionKeys.all, 'detail', id] as const,
};

export const statsKeys = { all: ['stats'] as const };

export function useSessions(params: { module?: ModuleId | undefined; limit?: number } = {}) {
  return useQuery({
    queryKey: sessionKeys.list(params),
    queryFn: () => invoke('sessions:list', params),
  });
}

export function useSessionDetail(id: string | undefined) {
  return useQuery({
    queryKey: sessionKeys.detail(id ?? ''),
    queryFn: () => invoke('sessions:get', { id: id ?? '' }),
    enabled: Boolean(id),
  });
}

export function useUsageStats() {
  return useQuery({
    queryKey: statsKeys.all,
    queryFn: () => invoke('stats:get'),
  });
}

export function useDeleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invoke('sessions:delete', { id }),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: sessionKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
    },
  });
}
