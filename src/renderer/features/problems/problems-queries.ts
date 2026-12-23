import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import type {
  CodingProblem,
  CodingProblemFieldsInput,
  ListCodingProblemsInput,
} from '@shared/contracts/coding-problems';

export function useCodingProblems(params: NonNullable<ListCodingProblemsInput> = {}) {
  return useQuery({
    queryKey: queryKeys.problems.list(params),
    queryFn: () => invoke('problems:list', params),
    // Keep the previous list on screen while a new filter loads.
    placeholderData: (previous) => previous,
  });
}

export function useCreateProblem() {
  return useMutation({
    mutationFn: (input: CodingProblemFieldsInput) => invoke('problems:create', input),
    meta: {
      invalidates: invalidationGroups.problems,
      successMessage: 'Problem saved',
      // The form shows conflicts (duplicate title) next to the field.
      errorMessage: false,
    },
  });
}

export function useUpdateProblem() {
  return useMutation({
    mutationFn: (input: Partial<CodingProblemFieldsInput> & { id: string }) =>
      invoke('problems:update', input),
    meta: { invalidates: invalidationGroups.problems, errorMessage: false },
  });
}

/**
 * Quick toggles (favorite, status) update the cached lists immediately and roll back
 * if the write fails.
 */
export function useQuickUpdateProblem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      input: Pick<CodingProblem, 'id'> & Partial<Pick<CodingProblem, 'favorite' | 'status'>>,
    ) => invoke('problems:update', input),
    meta: { invalidates: invalidationGroups.problems, errorMessage: 'Problem not updated' },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.problems.all });
      const snapshots = queryClient.getQueriesData<CodingProblem[]>({
        queryKey: queryKeys.problems.all,
      });
      queryClient.setQueriesData<CodingProblem[]>(
        { queryKey: [...queryKeys.problems.all, 'list'] },
        (list) => list?.map((item) => (item.id === input.id ? { ...item, ...input } : item)),
      );
      return { snapshots };
    },
    onError: (_error, _input, context) => {
      for (const [key, data] of context?.snapshots ?? []) queryClient.setQueryData(key, data);
    },
  });
}

export function useProblemDetail(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.problems.detail(id ?? ''),
    queryFn: () => invoke('problems:get', { id: id ?? '' }),
    enabled: Boolean(id),
  });
}

export function useDeleteProblem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invoke('problems:delete', { id }),
    meta: { invalidates: invalidationGroups.problems, successMessage: 'Problem deleted' },
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.problems.detail(id) });
    },
  });
}
