import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@renderer/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import { Input } from '@renderer/components/ui/input';
import { FieldError, Label } from '@renderer/components/ui/label';
import { renameConversationInputSchema } from '@shared/contracts/conversations';
import { useRenameConversation } from '../conversations-queries';

const formSchema = renameConversationInputSchema.pick({ title: true });

interface RenameConversationDialogProps {
  conversation: { id: string; title: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RenameConversationDialog({
  conversation,
  open,
  onOpenChange,
}: RenameConversationDialogProps) {
  const rename = useRenameConversation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(formSchema),
    values: { title: conversation.title },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            void handleSubmit((values) => {
              rename.mutate(
                { id: conversation.id, title: values.title },
                {
                  onSuccess: () => {
                    onOpenChange(false);
                  },
                },
              );
            })(event);
          }}
        >
          <DialogHeader>
            <DialogTitle>Rename conversation</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="conversation-title">Title</Label>
            <Input
              id="conversation-title"
              autoFocus
              aria-invalid={errors.title ? true : undefined}
              {...register('title')}
            />
            <FieldError>{errors.title?.message}</FieldError>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={rename.isPending}>
              {rename.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
