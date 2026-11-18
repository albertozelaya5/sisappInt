import { FileQuestion, MessageSquareText, Trash2 } from 'lucide-react';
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
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { DeleteSessionDialog } from '@renderer/features/sessions/components/delete-session-dialog';
import { useSessionDetail } from '@renderer/features/sessions/sessions-queries';
import { formatDateTime, formatDuration, formatModel, pluralize } from '@renderer/lib/format';
import { IpcClientError } from '@renderer/lib/ipc-client';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES } from '@shared/contracts/modules';

export function SessionDetailPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const session = useSessionDetail(sessionId);
  const openAssistantSession = useUiStore((state) => state.openAssistantSession);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const back = { to: '/history', label: 'Interview History' };

  if (session.isPending) {
    return (
      <>
        <Header back={back} title="Loading session…" />
        <LoadingIndicator variant="skeleton" rows={8} label="Loading session" />
      </>
    );
  }

  if (session.error) {
    const notFound = session.error instanceof IpcClientError && session.error.code === 'NOT_FOUND';
    return (
      <>
        <Header back={back} title={notFound ? 'Session not found' : 'Could not load session'} />
        <Card>
          {notFound ? (
            <EmptyState
              icon={FileQuestion}
              title="This session doesn’t exist"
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
              error={session.error}
              onRetry={() => void session.refetch()}
            />
          )}
        </Card>
      </>
    );
  }

  const data = session.data;
  const module = MODULES[data.module];
  const Icon = MODULE_ICONS[data.module];

  return (
    <>
      <Header
        back={back}
        icon={Icon}
        title={data.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge variant="outline">{module.label}</Badge>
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
                openAssistantSession(data.module, data.id);
                void navigate(module.path);
              }}
            >
              <MessageSquareText aria-hidden /> Continue in assistant
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmDelete(true);
              }}
              aria-label="Delete session"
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

      <DeleteSessionDialog
        session={confirmDelete ? data : null}
        onOpenChange={setConfirmDelete}
        onDeleted={() => void navigate('/history', { replace: true })}
      />
    </>
  );
}
