import { QueryClient } from '@tanstack/react-query';
import { IpcClientError } from './ipc-client';

/** Local IPC is fast and deterministic: retry only unexpected failures, once. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          failureCount < 1 && !(error instanceof IpcClientError && error.code !== 'INTERNAL_ERROR'),
      },
      mutations: { retry: false },
    },
  });
}
