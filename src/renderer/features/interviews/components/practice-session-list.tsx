import { MessagesSquare, MoreHorizontal, Square, Timer, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@renderer/components/confirm-dialog';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@renderer/components/ui/dropdown-menu';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { formatDateTime, formatElapsed, pluralize } from '@renderer/lib/format';
import { MODULES } from '@shared/contracts/modules';
import type { InterviewSession, InterviewStatus } from '@shared/contracts/interview-sessions';
import { useDeleteInterviewSession, useUpdateInterviewSession } from '../interviews-queries';
import { ElapsedTime } from './elapsed-time';

const STATUS_UI: Record<
  InterviewStatus,
  { label: string; variant: 'success' | 'warning' | 'outline' }
> = {
  active: { label: 'In progress', variant: 'warning' },
  completed: { label: 'Completed', variant: 'success' },
  abandoned: { label: 'Abandoned', variant: 'outline' },
};

interface PracticeSessionListProps {
  sessions: InterviewSession[];
  empty: ReactNode;
  onShowConversations: (session: InterviewSession) => void;
}

export function PracticeSessionList({
  sessions,
  empty,
  onShowConversations,
}: PracticeSessionListProps) {
  const update = useUpdateInterviewSession();
  const remove = useDeleteInterviewSession();
  const [toDelete, setToDelete] = useState<InterviewSession | null>(null);

  if (sessions.length === 0) return empty;

  return (
    <>
      {/* @container: secondary details hide based on the card's width, not the window's. */}
      <ul className="@container divide-y">
        {sessions.map((session) => {
          const Icon = MODULE_ICONS[session.module];
          const status = STATUS_UI[session.status];
          return (
            <li key={session.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg border bg-muted/40 text-muted-foreground"
              >
                <Icon className="size-4" />
              </span>
              <div className="w-0 min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{session.title}</p>
                <p className="truncate text-[13px] text-muted-foreground">
                  <span className="hidden @lg:inline">{MODULES[session.module].label} · </span>
                  {formatDateTime(session.startedAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                <Badge variant={status.variant} className="hidden @md:inline-flex">
                  {status.label}
                </Badge>
                <span className="inline-flex w-16 items-center gap-1 tabular-nums">
                  <Timer className="size-3.5" aria-hidden />
                  {session.status === 'active' ? (
                    <ElapsedTime startedAt={session.startedAt} />
                  ) : (
                    formatElapsed(session.durationSeconds ?? 0)
                  )}
                </span>
                <span className="hidden w-28 @2xl:inline">
                  {pluralize(session.conversationCount, 'conversation')}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label={`Actions for ${session.title}`}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={session.conversationCount === 0}
                      onSelect={() => {
                        onShowConversations(session);
                      }}
                    >
                      <MessagesSquare /> Show conversations
                    </DropdownMenuItem>
                    {session.status === 'active' && (
                      <DropdownMenuItem
                        onSelect={() => {
                          update.mutate({ id: session.id, status: 'completed' });
                        }}
                      >
                        <Square /> End session
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        setToDelete(session);
                      }}
                    >
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null);
            remove.reset();
          }
        }}
        title="Delete this practice session?"
        description="Its feedback is deleted too. Conversations from the session are kept in your history."
        confirmLabel="Delete session"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={() => {
          if (!toDelete) return;
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              setToDelete(null);
            },
          });
        }}
      />
    </>
  );
}
