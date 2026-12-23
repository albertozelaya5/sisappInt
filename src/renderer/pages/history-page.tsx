import { History, Search, SearchX, Star, Timer, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { Header } from '@renderer/components/layout/header';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent } from '@renderer/components/ui/card';
import { Input } from '@renderer/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { ConversationList } from '@renderer/features/conversations/components/conversation-list';
import { useConversations } from '@renderer/features/conversations/conversations-queries';
import { KnowledgeBank } from '@renderer/features/knowledge/KnowledgeBank';
import { PracticeSessionList } from '@renderer/features/interviews/components/practice-session-list';
import {
  useInterviewSession,
  useInterviewSessions,
} from '@renderer/features/interviews/interviews-queries';
import { MODULES, MODULE_IDS, moduleIdSchema } from '@shared/contracts/modules';

const ALL = 'all';

/** Filters live in the URL (`?view=&module=&session=`) so they survive navigation. */
export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');

  const viewParam = searchParams.get('view');
  const view: 'conversations' | 'practice' | 'knowledge' =
    viewParam === 'practice'
      ? 'practice'
      : viewParam === 'knowledge'
        ? 'knowledge'
        : 'conversations';
  const parsedModule = moduleIdSchema.safeParse(searchParams.get('module'));
  const module = parsedModule.success ? parsedModule.data : undefined;
  const sessionFilter = searchParams.get('session') ?? undefined;

  const setParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <Header
        icon={History}
        title="Interview History"
        description="Everything is saved locally. Open a conversation to read or continue it."
      />

      <Tabs
        value={view}
        onValueChange={(value) => {
          setParam('view', value === 'practice' ? 'practice' : undefined);
        }}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <TabsList aria-label="What to show">
            <TabsTrigger value="conversations">Conversations</TabsTrigger>
            <TabsTrigger value="practice">
              <Timer className="size-3.5" aria-hidden /> Practice sessions
            </TabsTrigger>
            <TabsTrigger value="knowledge">
              <Star className="size-3.5" aria-hidden /> Knowledge
            </TabsTrigger>
          </TabsList>
          {/* min-w-0: lets the module list scroll inside its own box on narrow layouts. */}
          <Tabs
            className="max-w-full min-w-0"
            value={module ?? ALL}
            onValueChange={(value) => {
              setParam('module', value === ALL ? undefined : value);
            }}
          >
            <TabsList aria-label="Filter by module">
              <TabsTrigger value={ALL}>All modules</TabsTrigger>
              {MODULE_IDS.map((id) => (
                <TabsTrigger key={id} value={id}>
                  {MODULES[id].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <TabsContent value="conversations" className="mt-0">
          <ConversationsView
            module={module}
            sessionFilter={sessionFilter}
            onClearSession={() => {
              setParam('session', undefined);
            }}
            query={query}
            onQueryChange={setQuery}
          />
        </TabsContent>
        <TabsContent value="practice" className="mt-0">
          <PracticeView
            module={module}
            onShowConversations={(id) => {
              const next = new URLSearchParams(searchParams);
              next.delete('view');
              next.set('session', id);
              setSearchParams(next, { replace: true });
            }}
          />
        </TabsContent>
        <TabsContent value="knowledge" className="mt-0">
          <KnowledgeBank />
        </TabsContent>
      </Tabs>
    </>
  );
}

interface ConversationsViewProps {
  module: (typeof MODULE_IDS)[number] | undefined;
  sessionFilter: string | undefined;
  onClearSession: () => void;
  query: string;
  onQueryChange: (query: string) => void;
}

function ConversationsView({
  module,
  sessionFilter,
  onClearSession,
  query,
  onQueryChange,
}: ConversationsViewProps) {
  const conversations = useConversations({
    limit: 200,
    ...(module ? { module } : {}),
    ...(sessionFilter ? { interviewSessionId: sessionFilter } : {}),
  });
  const session = useInterviewSession(sessionFilter ?? null);
  const needle = query.trim().toLowerCase();
  const visible = (conversations.data ?? []).filter(
    (item) =>
      !needle ||
      item.title.toLowerCase().includes(needle) ||
      item.lastMessagePreview.toLowerCase().includes(needle),
  );

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {sessionFilter && (
            <Badge variant="outline" className="gap-2 py-1">
              <Timer className="size-3" aria-hidden />
              {session.data?.title ?? 'Practice session'}
              <button
                type="button"
                onClick={onClearSession}
                aria-label="Clear practice session filter"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" aria-hidden />
              </button>
            </Badge>
          )}
          <div className="relative ml-auto w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(event) => {
                onQueryChange(event.target.value);
              }}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="pl-9"
            />
          </div>
        </div>

        {conversations.isPending ? (
          <LoadingIndicator variant="skeleton" rows={6} label="Loading history" />
        ) : conversations.error ? (
          <ErrorState
            variant="block"
            title="Could not load your history"
            error={conversations.error}
            onRetry={() => void conversations.refetch()}
          />
        ) : (
          <ConversationList
            conversations={visible}
            showModule={!module}
            empty={
              needle ? (
                <EmptyState
                  icon={SearchX}
                  title="No matching conversations"
                  description={`Nothing matches “${query.trim()}”.`}
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onQueryChange('');
                      }}
                    >
                      Clear search
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={History}
                  title={
                    module
                      ? `No ${MODULES[module].label} conversations yet`
                      : 'No conversations yet'
                  }
                  description="Start a conversation with the assistant and it will be saved here."
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        openAssistantWithDraft(module ?? 'general', '');
                      }}
                    >
                      Start a conversation
                    </Button>
                  }
                />
              )
            }
          />
        )}
      </CardContent>
    </Card>
  );
}

function PracticeView({
  module,
  onShowConversations,
}: {
  module: (typeof MODULE_IDS)[number] | undefined;
  onShowConversations: (id: string) => void;
}) {
  const sessions = useInterviewSessions({ limit: 200, ...(module ? { module } : {}) });
  return (
    <Card>
      <CardContent>
        {sessions.isPending ? (
          <LoadingIndicator variant="skeleton" rows={5} label="Loading practice sessions" />
        ) : sessions.error ? (
          <ErrorState
            variant="block"
            title="Could not load practice sessions"
            error={sessions.error}
            onRetry={() => void sessions.refetch()}
          />
        ) : (
          <PracticeSessionList
            sessions={sessions.data}
            onShowConversations={(session) => {
              onShowConversations(session.id);
            }}
            empty={
              <EmptyState
                icon={Timer}
                title="No practice sessions yet"
                description="Use “Start practice session” on a module page to time a session and group its conversations."
              />
            }
          />
        )}
      </CardContent>
    </Card>
  );
}
