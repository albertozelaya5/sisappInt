import { ArrowUp, History, MessageSquarePlus, Settings, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChatMessage } from '@renderer/components/chat-message';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Textarea } from '@renderer/components/ui/input';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { formatDuration, formatModel } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES, type ModuleId } from '@shared/contracts/modules';
import { useAssistantChat } from '../use-assistant-chat';

interface AssistantPanelProps {
  module: ModuleId;
  onClose: () => void;
  className?: string;
}

/** Contextual assistant: its conversation follows the module of the current page. */
export function AssistantPanel({ module, onClose, className }: AssistantPanelProps) {
  const navigate = useNavigate();
  const chat = useAssistantChat(module);
  const definition = MODULES[module];
  const ModuleIcon = MODULE_ICONS[module];
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const { provider, model, isReady, isPending: providerPending } = chat.activeProvider;

  const messageCount = chat.messages.length;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messageCount, chat.pendingText]);

  // Focus the composer when the panel opens, the module changes or a starter prefills it.
  const focusRequest = useUiStore((state) => state.composerFocusRequest);
  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.focus();
    composer.setSelectionRange(composer.value.length, composer.value.length);
  }, [module, focusRequest]);

  const showEmpty = !chat.sessionId && !chat.pendingText;

  return (
    <aside
      aria-label="Assistant"
      className={cn('flex h-full w-[400px] flex-col border-l bg-background', className)}
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ModuleIcon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate text-[13px] font-medium">
            {chat.session.data?.title ?? 'Assistant'}
          </span>
        </span>
        <Badge variant="outline" className="shrink-0">
          {definition.label}
        </Badge>
        <Tooltip content="New chat">
          <Button
            size="icon"
            variant="ghost"
            className="size-7"
            onClick={chat.startNewChat}
            aria-label="New chat"
          >
            <MessageSquarePlus />
          </Button>
        </Tooltip>
        {chat.sessionId && (
          <Tooltip content="Open in history">
            <Button
              size="icon"
              variant="ghost"
              className="size-7"
              aria-label="Open in history"
              onClick={() => void navigate(`/history/${chat.sessionId ?? ''}`)}
            >
              <History />
            </Button>
          </Tooltip>
        )}
        <Tooltip content="Close" shortcut="Ctrl J">
          <Button
            size="icon"
            variant="ghost"
            className="size-7"
            onClick={onClose}
            aria-label="Close assistant"
          >
            <X />
          </Button>
        </Tooltip>
      </header>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-4">
        {!providerPending && !isReady && (
          <ErrorState
            className="mb-4"
            title="AI provider not connected"
            error={new Error(provider?.stateDetail ?? 'Choose an AI provider in Settings.')}
            action={
              <Button size="sm" variant="outline" asChild>
                <Link to="/settings?tab=ai">
                  <Settings /> AI settings
                </Link>
              </Button>
            }
          />
        )}

        {chat.session.isPending && chat.sessionId ? (
          <LoadingIndicator variant="skeleton" rows={4} label="Loading conversation" />
        ) : chat.session.error && chat.sessionId ? (
          <ErrorState error={chat.session.error} onRetry={() => void chat.session.refetch()} />
        ) : showEmpty ? (
          <EmptyState
            size="sm"
            icon={ModuleIcon}
            title={`New ${definition.label.toLowerCase()} chat`}
            description={definition.summary}
            action={
              <div className="mt-2 grid gap-1.5 text-left">
                {definition.starters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="rounded-lg border bg-card px-3 py-2 text-left text-[13px] text-muted-foreground transition-colors hover:border-input hover:text-foreground"
                    onClick={() => {
                      chat.setInput(starter);
                      composerRef.current?.focus();
                    }}
                  >
                    {starter.split('\n')[0]}
                  </button>
                ))}
              </div>
            }
          />
        ) : (
          <div className="flex min-w-0 flex-col gap-5">
            {chat.messages.map((message) => (
              <ChatMessage
                key={message.id}
                role={message.role}
                content={message.content}
                meta={
                  message.role === 'assistant'
                    ? [
                        formatModel(message.model),
                        message.durationMs ? formatDuration(message.durationMs) : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : undefined
                }
              />
            ))}
            {chat.pendingText && (
              <>
                <ChatMessage role="user" content={chat.pendingText} pending />
                <LoadingIndicator
                  variant="dots"
                  label={`${model?.label ?? 'Assistant'} is thinking…`}
                />
              </>
            )}
          </div>
        )}

        {chat.sendError && (
          <ErrorState
            className="mt-4"
            title="Message not sent"
            error={chat.sendError}
            onRetry={chat.submit}
          />
        )}
        <div ref={endRef} />
      </div>

      <form
        className="shrink-0 border-t p-3"
        onSubmit={(event) => {
          event.preventDefault();
          chat.submit();
        }}
      >
        <div className="rounded-xl border bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
          <Textarea
            ref={composerRef}
            value={chat.input}
            onChange={(event) => {
              chat.setInput(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                chat.submit();
              }
            }}
            rows={2}
            maxLength={20_000}
            placeholder={isReady ? 'Message the assistant…' : 'Connect an AI provider to start'}
            aria-label="Message"
            className="field-sizing-content max-h-48 min-h-16 border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <div className="flex items-center justify-between gap-2 px-2.5 pb-2">
            <span className="truncate text-xs text-muted-foreground">
              {provider && isReady
                ? `${provider.label.split(' (')[0] ?? ''} · ${model?.label ?? ''}`
                : ''}
            </span>
            <Tooltip content="Send" shortcut="Enter">
              <Button
                type="submit"
                size="icon"
                className="size-7 rounded-lg"
                disabled={!chat.canSend || chat.input.trim() === ''}
                aria-label="Send message"
              >
                <ArrowUp />
              </Button>
            </Tooltip>
          </div>
        </div>
      </form>
    </aside>
  );
}
