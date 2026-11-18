import { ExternalLink, MessageSquareText, MoreHorizontal, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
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
import { formatRelativeTime, pluralize } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES } from '@shared/contracts/modules';
import type { SessionSummary } from '@shared/contracts/sessions';
import { DeleteSessionDialog } from './delete-session-dialog';

interface SessionListProps {
  sessions: SessionSummary[];
  /** Rendered when `sessions` is empty. */
  empty: ReactNode;
  showModule?: boolean;
  compact?: boolean;
}

export function SessionList({
  sessions,
  empty,
  showModule = true,
  compact = false,
}: SessionListProps) {
  const navigate = useNavigate();
  const openAssistantSession = useUiStore((state) => state.openAssistantSession);
  const [toDelete, setToDelete] = useState<SessionSummary | null>(null);

  if (sessions.length === 0) return empty;

  /** Continue in the assistant, on the session's own module page. */
  const continueSession = (session: SessionSummary) => {
    openAssistantSession(session.module, session.id);
    void navigate(MODULES[session.module].path);
  };

  return (
    <>
      <ul className="divide-y">
        {sessions.map((session) => {
          const Icon = MODULE_ICONS[session.module];
          return (
            <li
              key={session.id}
              className="group relative flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg border bg-muted/40 text-muted-foreground group-hover:text-foreground"
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/history/${session.id}`}
                  className="block truncate text-sm font-medium outline-none after:absolute after:inset-0 hover:text-primary focus-visible:text-primary"
                >
                  {session.title}
                </Link>
                {!compact && (
                  <p className="truncate text-[13px] text-muted-foreground">
                    {session.lastMessagePreview}
                  </p>
                )}
              </div>
              <div
                className={cn('flex shrink-0 items-center gap-2', compact ? 'text-xs' : 'text-xs')}
              >
                {showModule && <Badge variant="outline">{MODULES[session.module].label}</Badge>}
                <span className="hidden text-muted-foreground tabular-nums sm:inline">
                  {pluralize(session.messageCount, 'message')}
                </span>
                <span className="w-24 text-right text-muted-foreground">
                  {formatRelativeTime(session.updatedAt)}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="relative z-10 size-7"
                      aria-label={`Actions for ${session.title}`}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => void navigate(`/history/${session.id}`)}>
                      <ExternalLink /> Open transcript
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        continueSession(session);
                      }}
                    >
                      <MessageSquareText /> Continue in assistant
                    </DropdownMenuItem>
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
      <DeleteSessionDialog
        session={toDelete}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
      />
    </>
  );
}
