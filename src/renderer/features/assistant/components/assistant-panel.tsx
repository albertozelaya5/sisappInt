import {
  ArrowUp,
  History,
  Loader2,
  Mic,
  MessageSquarePlus,
  Settings,
  Square,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import { useDictation } from '@renderer/features/voice/use-dictation';
import { useVoiceConfig, useVoiceReadiness } from '@renderer/features/voice/voice-queries';
import { DEFAULT_VOICE_CONFIG } from '@shared/contracts/voice';
import { formatDuration, formatModel } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import { useAppPreferencesStore } from '@renderer/stores/app-preferences-store';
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

  // Dictation: the mic fills the composer; the user reviews the text and sends it.
  const voiceConfig = useVoiceConfig();
  const voiceReadiness = useVoiceReadiness();
  const [needsVoiceSetup, setNeedsVoiceSetup] = useState(false);
  const inputRef = useRef(chat.input);
  useEffect(() => {
    inputRef.current = chat.input;
  }, [chat.input]);
  const dictation = useDictation({
    language: (voiceConfig.data ?? DEFAULT_VOICE_CONFIG).language,
    onText: (text) => {
      const current = inputRef.current.trimEnd();
      chat.setInput(current ? `${current} ${text}` : text);
      composerRef.current?.focus();
    },
  });
  const dictating = dictation.status === 'recording';
  const transcribing = dictation.status === 'transcribing';
  const toggleDictation = () => {
    if (voiceReadiness.data && !voiceReadiness.data.ready) {
      setNeedsVoiceSetup(true);
      return;
    }
    setNeedsVoiceSetup(false);
    dictation.toggle();
  };

  const sendWithEnter = useAppPreferencesStore((state) => state.sendWithEnter);
  const showEmpty = !chat.conversationId && !chat.pendingText;
  const notReadyReason =
    provider?.config.enabled === false
      ? `${provider.label} is turned off in Settings → AI.`
      : (provider?.stateDetail ?? 'Choose an AI provider in Settings.');

  return (
    <aside
      aria-label="Assistant"
      className={cn('flex h-full w-[400px] flex-col border-l bg-background', className)}
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ModuleIcon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate text-[13px] font-medium">
            {chat.conversation.data?.title ?? 'Assistant'}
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
        {chat.conversationId && (
          <Tooltip content="Open in history">
            <Button
              size="icon"
              variant="ghost"
              className="size-7"
              aria-label="Open in history"
              onClick={() => void navigate(`/history/${chat.conversationId ?? ''}`)}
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
            error={new Error(notReadyReason)}
            action={
              <Button size="sm" variant="outline" asChild>
                <Link to="/settings?tab=ai">
                  <Settings /> AI settings
                </Link>
              </Button>
            }
          />
        )}

        {chat.conversation.isPending && chat.conversationId ? (
          <LoadingIndicator variant="skeleton" rows={4} label="Loading conversation" />
        ) : chat.conversation.error && chat.conversationId ? (
          <ErrorState
            error={chat.conversation.error}
            onRetry={() => void chat.conversation.refetch()}
          />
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
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              const modifier = event.ctrlKey || event.metaKey;
              const sends = sendWithEnter ? !event.shiftKey : modifier;
              if (sends) {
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
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {dictating
                ? 'Listening… click the mic to finish'
                : transcribing
                  ? 'Transcribing…'
                  : provider && isReady
                    ? `${provider.label.split(' (')[0] ?? ''} · ${model?.label ?? ''}`
                    : ''}
            </span>
            <Tooltip content={dictating ? 'Stop and transcribe' : 'Dictate with your voice'}>
              <Button
                type="button"
                size="icon"
                variant={dictating ? 'default' : 'ghost'}
                className={cn('size-7 rounded-lg', dictating && 'animate-pulse')}
                disabled={transcribing}
                onClick={toggleDictation}
                aria-label={dictating ? 'Stop dictation' : 'Start dictation'}
                aria-pressed={dictating}
              >
                {transcribing ? (
                  <Loader2 className="animate-spin" />
                ) : dictating ? (
                  <Square />
                ) : (
                  <Mic />
                )}
              </Button>
            </Tooltip>
            <Tooltip content="Send" shortcut={sendWithEnter ? 'Enter' : 'Ctrl Enter'}>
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
        {(dictation.error ?? needsVoiceSetup) && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {dictation.error ?? (
              <>
                Speech-to-text is not set up yet.{' '}
                <Link to="/voice" className="underline underline-offset-2">
                  Set it up in Voice
                </Link>
                .
              </>
            )}
          </p>
        )}
      </form>
    </aside>
  );
}
