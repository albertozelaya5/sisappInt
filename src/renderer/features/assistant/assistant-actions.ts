import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import { useUiStore } from '@renderer/stores/ui-store';
import type { ModuleId } from '@shared/contracts/modules';

/**
 * Actions that span the UI store (panel) and the interview-session store (which
 * conversation/draft). Plain functions so they work from event handlers anywhere.
 */
export function openAssistantWithDraft(module: ModuleId, text: string): void {
  useInterviewSessionStore.getState().startDraft(module, text);
  useUiStore.getState().focusAssistant();
}

export function openAssistantConversation(module: ModuleId, conversationId: string): void {
  useInterviewSessionStore.getState().setActiveConversation(module, conversationId);
  useUiStore.getState().focusAssistant();
}
