import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups, queryKeys } from '@renderer/lib/query-keys';
import type { ListConversationsInput } from '@shared/contracts/conversations';

export function useConversations(params: NonNullable<ListConversationsInput> = {}) {
  return useQuery({
    queryKey: queryKeys.conversations.list(params),
    queryFn: () => invoke('conversations:list', params),
  });
}

export function useConversation(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.conversations.detail(id ?? ''),
    queryFn: () => invoke('conversations:get', { id: id ?? '' }),
    enabled: Boolean(id),
  });
}

export function useRenameConversation() {
  return useMutation({
    mutationFn: (input: { id: string; title: string }) => invoke('conversations:rename', input),
    meta: { invalidates: invalidationGroups.conversations, successMessage: 'Conversation renamed' },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invoke('conversations:delete', { id }),
    meta: { invalidates: invalidationGroups.conversations, successMessage: 'Conversation deleted' },
    onSuccess: (_result, id) => {
      // Drop the cached transcript so nothing refetches a record that's gone.
      queryClient.removeQueries({ queryKey: queryKeys.conversations.detail(id) });
    },
  });
}
