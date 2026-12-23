import { MutationCache, QueryCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import { RETRYABLE_ERROR_CODES } from '@shared/ipc/result';
import { getErrorMessage, IpcClientError } from './ipc-client';
import { toast } from './toast';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: Error;
    mutationMeta: {
      /** Query keys to invalidate once the mutation settles (success or error). */
      invalidates?: readonly QueryKey[];
      /** Toast shown on success. */
      successMessage?: string;
      /** Toast title on failure; `false` when the component shows the error itself. */
      errorMessage?: string | false;
    };
  }
}

const MAX_QUERY_RETRIES = 2;

/** Retry only failures that can succeed on their own (busy database, unexpected errors). */
export function isRetryable(error: unknown): boolean {
  return error instanceof IpcClientError ? RETRYABLE_ERROR_CODES.has(error.code) : true;
}

export function createQueryClient(): QueryClient {
  const queryCache = new QueryCache({
    // First-load errors are rendered inline by each screen. A failed background refresh
    // would otherwise go unnoticed while stale data stays on screen.
    onError: (error, query) => {
      if (query.state.data !== undefined) {
        toast.error('Could not refresh data', getErrorMessage(error));
      }
    },
  });

  const mutationCache = new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      const message = mutation.meta?.successMessage;
      if (message) toast.success(message);
    },
    onError: (error, _variables, _context, mutation) => {
      const title = mutation.meta?.errorMessage;
      if (title !== false) toast.error(title ?? 'Could not save changes', getErrorMessage(error));
    },
    // Declarative cache invalidation: each mutation lists what it makes stale in `meta`.
    // `client` is read when a mutation settles, long after it has been created below.
    onSettled: async (_data, _error, _variables, _context, mutation) => {
      const keys = mutation.meta?.invalidates ?? [];
      await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
    },
  });

  const client: QueryClient = new QueryClient({
    queryCache,
    mutationCache,
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        // IPC is local: never pause queries because the OS reports being offline.
        networkMode: 'always',
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => failureCount < MAX_QUERY_RETRIES && isRetryable(error),
        retryDelay: (attempt) => Math.min(250 * 2 ** attempt, 2_000),
      },
      mutations: {
        networkMode: 'always',
        // Writes are retried only when SQLite was busy, never after a real failure.
        retry: (failureCount, error) =>
          failureCount < 2 && error instanceof IpcClientError && error.code === 'DATABASE_BUSY',
        retryDelay: 300,
      },
    },
  });
  return client;
}
