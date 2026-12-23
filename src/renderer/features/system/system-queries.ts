import { useQuery } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { queryKeys } from '@renderer/lib/query-keys';

export function useAppInfo() {
  return useQuery({
    queryKey: queryKeys.appInfo,
    queryFn: () => invoke('app:get-info'),
    staleTime: Infinity,
  });
}

export function useUsageStats() {
  return useQuery({ queryKey: queryKeys.stats, queryFn: () => invoke('stats:get') });
}
