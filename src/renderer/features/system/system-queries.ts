import { useQuery } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';

export const systemKeys = {
  appInfo: ['system', 'app-info'] as const,
};

export function useAppInfo() {
  return useQuery({
    queryKey: systemKeys.appInfo,
    queryFn: () => invoke('app:get-info'),
    staleTime: Infinity,
  });
}
