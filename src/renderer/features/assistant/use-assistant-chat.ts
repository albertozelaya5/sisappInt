import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useConversation } from '@renderer/features/conversations/conversations-queries';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { invoke, IpcClientError } from '@renderer/lib/ipc-client';
import { invalidationGroups } from '@renderer/lib/query-keys';
import { useAppPreferencesStore } from '@renderer/stores/app-preferences-store';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import type { SendMessageInput } from '@shared/contracts/conversations';
import type { ModuleId } from '@shared/contracts/modules';

/**
 * Everything the assistant panel needs for one module: the active conversation,
 * sending (with an optimistic pending bubble), errors and the composer text.
 */
export function useAssistantChat(module: ModuleId) {
  const conversationId = useInterviewSessionStore(
    (state) => state.activeConversationByModule[module],
  );
  const input = useInterviewSessionStore((state) => state.composerByModule[module] ?? '');
  const interviewSessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const setActiveConversation = useInterviewSessionStore((state) => state.setActiveConversation);
  const setComposerText = useInterviewSessionStore((state) => state.setComposerText);

  const conversation = useConversation(conversationId);
  const activeProvider = useActiveProvider();

  const send = useMutation({
    mutationFn: (payload: SendMessageInput) => invoke('assistant:send', payload),
    // The panel shows send errors inline with a retry button.
    meta: { invalidates: invalidationGroups.conversations, errorMessage: false },
    onSuccess: (result) => {
      setActiveConversation(module, result.conversation.id);
    },
    onError: (_error, payload) => {
      // Give the text back so nothing the user typed is lost.
      const current = useInterviewSessionStore.getState().composerByModule[module] ?? '';
      if (!current.trim()) setComposerText(module, payload.content);
    },
  });

  const coachingDepth = useAppPreferencesStore((state) => state.aiCoachingDepth);
  const coachingLength = useAppPreferencesStore((state) => state.aiCoachingLength);

  // A conversation deleted elsewhere (e.g. from History) falls back to a new chat.
  useEffect(() => {
    if (conversation.error instanceof IpcClientError && conversation.error.code === 'NOT_FOUND') {
      setActiveConversation(module, null);
    }
  }, [conversation.error, module, setActiveConversation]);

  const submit = () => {
    const content = input.trim();
    const provider = activeProvider.provider;
    if (!content || send.isPending || !activeProvider.isReady || !provider) return;
    setComposerText(module, '');
    send.mutate({
      module,
      content,
      providerId: provider.id,
      coachDepth: coachingDepth,
      coachLength: coachingLength,
      ...(conversationId ? { conversationId } : {}),
      ...(!conversationId && interviewSessionId ? { interviewSessionId } : {}),
    });
  };

  const startNewChat = () => {
    setActiveConversation(module, null);
    send.reset();
  };

  return {
    conversationId,
    conversation,
    messages: conversation.data?.messages ?? [],
    input,
    setInput: (text: string) => {
      setComposerText(module, text);
    },
    submit,
    startNewChat,
    pendingText: send.isPending ? send.variables.content : null,
    sendError: send.isError ? send.error : null,
    activeProvider,
    canSend: activeProvider.isReady && !send.isPending,
  };
}
