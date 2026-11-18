import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import {
  sessionKeys,
  statsKeys,
  useSessionDetail,
} from '@renderer/features/sessions/sessions-queries';
import { invoke, IpcClientError } from '@renderer/lib/ipc-client';
import { useUiStore } from '@renderer/stores/ui-store';
import type { ModuleId } from '@shared/contracts/modules';
import type { SendMessageInput } from '@shared/contracts/sessions';

/**
 * Everything the assistant panel needs for one module: the active conversation,
 * sending (with an optimistic pending bubble), errors and the composer text.
 */
export function useAssistantChat(module: ModuleId) {
  const queryClient = useQueryClient();
  const sessionId = useUiStore((state) => state.activeSessionByModule[module]);
  const input = useUiStore((state) => state.composerByModule[module] ?? '');
  const setActiveSession = useUiStore((state) => state.setActiveSession);
  const setComposerText = useUiStore((state) => state.setComposerText);

  const session = useSessionDetail(sessionId);
  const activeProvider = useActiveProvider();

  const send = useMutation({
    mutationFn: (payload: SendMessageInput) => invoke('assistant:send', payload),
    onSuccess: (result) => {
      setActiveSession(module, result.session.id);
      void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
    },
    onError: (_error, payload) => {
      // Give the text back so nothing the user typed is lost.
      const current = useUiStore.getState().composerByModule[module] ?? '';
      if (!current.trim()) setComposerText(module, payload.content);
    },
  });

  // A session deleted elsewhere (e.g. from History) falls back to a new chat.
  useEffect(() => {
    if (session.error instanceof IpcClientError && session.error.code === 'NOT_FOUND') {
      setActiveSession(module, null);
    }
  }, [session.error, module, setActiveSession]);

  const setInput = (text: string) => {
    setComposerText(module, text);
  };

  const submit = () => {
    const content = input.trim();
    if (!content || send.isPending || !activeProvider.isReady) return;
    setComposerText(module, '');
    send.mutate({ module, content, ...(sessionId ? { sessionId } : {}) });
  };

  const startNewChat = () => {
    setActiveSession(module, null);
    send.reset();
  };

  return {
    sessionId,
    session,
    messages: session.data?.messages ?? [],
    input,
    setInput,
    submit,
    startNewChat,
    pendingText: send.isPending ? send.variables.content : null,
    sendError: send.isError ? send.error : null,
    activeProvider,
    canSend: activeProvider.isReady && !send.isPending,
  };
}
