import { FileQuestion, MessageSquareText, Pencil, Timer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ChatMessage } from '@renderer/components/chat-message';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { Header } from '@renderer/components/layout/header';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent } from '@renderer/components/ui/card';
import { openAssistantConversation } from '@renderer/features/assistant/assistant-actions';
import { DeleteConversationDialog } from '@renderer/features/conversations/components/delete-conversation-dialog';
import { RenameConversationDialog } from '@renderer/features/conversations/components/rename-conversation-dialog';
import { useConversation } from '@renderer/features/conversations/conversations-queries';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { formatDateTime, formatDuration, formatModel, pluralize } from '@renderer/lib/format';
import { IpcClientError } from '@renderer/lib/ipc-client';
import { MODULES } from '@shared/contracts/modules';

export function ConversationPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const conversation = useConversation(conversationId);
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);
  const back = { to: '/history', label: 'Interview History' };

  if (conversation.isPending) {
    return (
      <>
        <Header back={back} title="Loading conversation…" />
        <LoadingIndicator variant="skeleton" rows={8} label="Loading conversation" />
      </>
    );
  }

  if (conversation.error) {
    const notFound =
      conversation.error instanceof IpcClientError && conversation.error.code === 'NOT_FOUND';
    return (
      <>
        <Header back={back} title={notFound ? 'Conversation not found' : 'Could not load it'} />
        <Card>
          {notFound ? (
            <EmptyState
              icon={FileQuestion}
              title="This conversation doesn’t exist"
              description="It may have been deleted."
              action={
                <Button size="sm" variant="outline" asChild>
                  <Link to="/history">Back to history</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState
              variant="block"
              error={conversation.error}
              onRetry={() => void conversation.refetch()}
            />
          )}
        </Card>
      </>
    );
  }

  const data = conversation.data;
  const module = MODULES[data.module];

  return (
    <>
      <Header
        back={back}
        icon={MODULE_ICONS[data.module]}
        title={data.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge variant="outline">{module.label}</Badge>
            {data.interviewSessionId && (
              <Badge variant="outline">
                <Timer className="size-3" aria-hidden /> Practice session
              </Badge>
            )}
            <span>{formatDateTime(data.createdAt)}</span>
            <span aria-hidden>·</span>
            <span>{pluralize(data.messageCount, 'message')}</span>
          </span>
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                openAssistantConversation(data.module, data.id);
                void navigate(module.path);
              }}
            >
              <MessageSquareText aria-hidden /> Continue in assistant
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDialog('rename');
              }}
            >
              <Pencil aria-hidden /> Rename
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDialog('delete');
              }}
            >
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 py-6">
          {data.messages.map((message) => (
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
        </CardContent>
      </Card>

      <RenameConversationDialog
        conversation={data}
        open={dialog === 'rename'}
        onOpenChange={(open) => {
          setDialog(open ? 'rename' : null);
        }}
      />
      <DeleteConversationDialog
        conversation={dialog === 'delete' ? data : null}
        onOpenChange={(open) => {
          setDialog(open ? 'delete' : null);
        }}
        onDeleted={() => void navigate('/history', { replace: true })}
      />
    </>
  );
}
