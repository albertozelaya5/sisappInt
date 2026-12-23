import { ConfirmDialog } from '@renderer/components/confirm-dialog';
import type { ConversationSummary } from '@shared/contracts/conversations';
import { useDeleteConversation } from '../conversations-queries';

interface DeleteConversationDialogProps {
  conversation: Pick<ConversationSummary, 'id' | 'title'> | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteConversationDialog({
  conversation,
  onOpenChange,
  onDeleted,
}: DeleteConversationDialogProps) {
  const deleteConversation = useDeleteConversation();

  return (
    <ConfirmDialog
      open={conversation !== null}
      onOpenChange={(open) => {
        if (!open) deleteConversation.reset();
        onOpenChange(open);
      }}
      title="Delete this conversation?"
      description={`“${conversation?.title ?? ''}” and all its messages will be removed from this device. This can’t be undone.`}
      confirmLabel="Delete conversation"
      pendingLabel="Deleting…"
      pending={deleteConversation.isPending}
      error={deleteConversation.error}
      onConfirm={() => {
        if (!conversation) return;
        deleteConversation.mutate(conversation.id, {
          onSuccess: () => {
            onOpenChange(false);
            onDeleted?.();
          },
        });
      }}
    />
  );
}
