import { ErrorState } from '@renderer/components/error-state';
import { Button } from '@renderer/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import type { SessionSummary } from '@shared/contracts/sessions';
import { useDeleteSession } from '../sessions-queries';

interface DeleteSessionDialogProps {
  session: Pick<SessionSummary, 'id' | 'title'> | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteSessionDialog({
  session,
  onOpenChange,
  onDeleted,
}: DeleteSessionDialogProps) {
  const deleteSession = useDeleteSession();

  return (
    <Dialog
      open={session !== null}
      onOpenChange={(open) => {
        if (!open) deleteSession.reset();
        onOpenChange(open);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this session?</DialogTitle>
          <DialogDescription>
            “{session?.title}” and all its messages will be removed from this device. This can’t be
            undone.
          </DialogDescription>
        </DialogHeader>
        {deleteSession.isError && (
          <ErrorState error={deleteSession.error} title="Could not delete" />
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={deleteSession.isPending || !session}
            onClick={() => {
              if (!session) return;
              deleteSession.mutate(session.id, {
                onSuccess: () => {
                  onOpenChange(false);
                  onDeleted?.();
                },
              });
            }}
          >
            {deleteSession.isPending ? 'Deleting…' : 'Delete session'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
