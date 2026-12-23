import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import type {
  CreateInterviewSessionInput,
  ListInterviewSessionsInput,
  UpdateInterviewSessionInput,
} from '@shared/contracts/interview-sessions';

export function useInterviewSessions(params: NonNullable<ListInterviewSessionsInput> = {}) {
  return useQuery({
    queryKey: queryKeys.interviews.list(params),
    queryFn: () => invoke('interviews:list', params),
  });
}

export function useInterviewSession(id: string | null) {
  return useQuery({
    queryKey: queryKeys.interviews.detail(id ?? ''),
    queryFn: () => invoke('interviews:get', { id: id ?? '' }),
    enabled: Boolean(id),
  });
}

/** Starts a practice session and makes it the current one. */
export function useStartInterviewSession() {
  const setActive = useInterviewSessionStore((state) => state.setActiveInterviewSession);
  return useMutation({
    mutationFn: (input: CreateInterviewSessionInput) => invoke('interviews:create', input),
    meta: {
      invalidates: invalidationGroups.interviews,
      errorMessage: 'Could not start the session',
    },
    onSuccess: (session) => {
      setActive(session.id);
    },
  });
}

export function useUpdateInterviewSession() {
  const queryClient = useQueryClient();
  const setActive = useInterviewSessionStore((state) => state.setActiveInterviewSession);
  return useMutation({
    mutationFn: (input: UpdateInterviewSessionInput) => invoke('interviews:update', input),
    meta: { invalidates: invalidationGroups.interviews, errorMessage: 'Session not updated' },
    onSuccess: (session) => {
      queryClient.setQueryData(queryKeys.interviews.detail(session.id), session);
      const { activeInterviewSessionId } = useInterviewSessionStore.getState();
      if (session.status !== 'active' && activeInterviewSessionId === session.id) setActive(null);
    },
  });
}

export function useDeleteInterviewSession() {
  const queryClient = useQueryClient();
  const setActive = useInterviewSessionStore((state) => state.setActiveInterviewSession);
  return useMutation({
    mutationFn: (id: string) => invoke('interviews:delete', { id }),
    meta: {
      invalidates: invalidationGroups.interviews,
      successMessage: 'Practice session deleted',
    },
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.interviews.detail(id) });
      if (useInterviewSessionStore.getState().activeInterviewSessionId === id) setActive(null);
    },
  });
}
