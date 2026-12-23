import { ExternalLink, MessageSquareText, MoreHorizontal, Timer, Trash2 } from 'lucide-react';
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
import { Tooltip } from '@renderer/components/ui/tooltip';
import { openAssistantConversation } from '@renderer/features/assistant/assistant-actions';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { formatRelativeTime, pluralize } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import { MODULES } from '@shared/contracts/modules';
import type { ConversationSummary } from '@shared/contracts/conversations';
import { DeleteConversationDialog } from './delete-conversation-dialog';

interface ConversationListProps {
  conversations: ConversationSummary[];
  /** Rendered when `conversations` is empty. */
  empty: ReactNode;
  showModule?: boolean;
  compact?: boolean;
}

export function ConversationList({
  conversations,
  empty,
  showModule = true,
  compact = false,
}: ConversationListProps) {
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<ConversationSummary | null>(null);

  if (conversations.length === 0) return empty;

  /** Continue in the assistant, on the conversation's own module page. */
  const continueConversation = (conversation: ConversationSummary) => {
    openAssistantConversation(conversation.module, conversation.id);
    void navigate(MODULES[conversation.module].path);
  };

  return (
    <>
      {/* @container: secondary details hide based on the list's width, not the window's. */}
      <ul className="@container divide-y">
        {conversations.map((conversation) => {
          const Icon = MODULE_ICONS[conversation.module];
          return (
            <li
              key={conversation.id}
              className="group relative flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg border bg-muted/40 text-muted-foreground group-hover:text-foreground"
              >
                <Icon className="size-4" />
              </span>
              <div className="w-0 min-w-0 flex-1">
                <Link
                  to={`/history/${conversation.id}`}
                  className="block truncate text-sm font-medium outline-none after:absolute after:inset-0 hover:text-primary focus-visible:text-primary"
                >
                  {conversation.title}
                </Link>
                {!compact && (
                  <p className="truncate text-[13px] text-muted-foreground">
                    {conversation.lastMessagePreview}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                {conversation.interviewSessionId && (
                  <Tooltip content="Part of a practice session">
                    <Timer
                      className="relative z-10 size-3.5 text-muted-foreground"
                      aria-label="Practice session"
                    />
                  </Tooltip>
                )}
                {showModule && (
                  <Badge variant="outline" className="hidden @xl:inline-flex">
                    {MODULES[conversation.module].label}
                  </Badge>
                )}
                {!compact && (
                  <span className="hidden text-muted-foreground tabular-nums @2xl:inline">
                    {pluralize(conversation.messageCount, 'message')}
                  </span>
                )}
                <span
                  className={cn(
                    'text-right text-muted-foreground',
                    compact ? 'w-20 whitespace-nowrap' : 'w-24',
                  )}
                >
                  {formatRelativeTime(conversation.updatedAt)}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="relative z-10 size-7"
                      aria-label={`Actions for ${conversation.title}`}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => void navigate(`/history/${conversation.id}`)}>
                      <ExternalLink /> Open transcript
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        continueConversation(conversation);
                      }}
                    >
                      <MessageSquareText /> Continue in assistant
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        setToDelete(conversation);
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
      <DeleteConversationDialog
        conversation={toDelete}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
      />
    </>
  );
}
