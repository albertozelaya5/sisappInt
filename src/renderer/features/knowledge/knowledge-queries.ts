import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import type {
  CreateSavedQuestionInput,
  ListSavedQuestionsInput,
  SavedQuestion,
  UpdateSavedQuestionInput,
} from '@shared/contracts/saved-questions';
export function useSavedQuestions(params: NonNullable<ListSavedQuestionsInput> = {}) {
  return useQuery({
    queryKey: queryKeys.savedQuestions.list(params),
    queryFn: () => invoke('saved-questions:list', params),
  });
}

export function useCreateSavedQuestion() {
  return useMutation({
    mutationFn: (input: CreateSavedQuestionInput) => invoke('saved-questions:create', input),
    meta: { invalidates: invalidationGroups.savedQuestions, successMessage: 'Question saved' },
  });
}

export function useUpdateSavedQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSavedQuestionInput) => invoke('saved-questions:update', input),
    meta: { invalidates: invalidationGroups.savedQuestions },
    onSuccess: (question) => {
      queryClient.setQueryData(queryKeys.savedQuestions.detail(question.id), question);
    },
  });
}

export function useDeleteSavedQuestion() {
  return useMutation({
    mutationFn: (id: string) => invoke('saved-questions:delete', { id }),
    meta: { invalidates: invalidationGroups.savedQuestions, successMessage: 'Question deleted' },
  });
}

export type { SavedQuestion };
