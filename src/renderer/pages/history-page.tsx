import { History, Search, SearchX } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { Header } from '@renderer/components/layout/header';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent } from '@renderer/components/ui/card';
import { Input } from '@renderer/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@renderer/components/ui/tabs';
import { SessionList } from '@renderer/features/sessions/components/session-list';
import { useSessions } from '@renderer/features/sessions/sessions-queries';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES, MODULE_IDS, moduleIdSchema } from '@shared/contracts/modules';

const ALL = 'all';

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const openAssistantWithDraft = useUiStore((state) => state.openAssistantWithDraft);

  const parsedModule = moduleIdSchema.safeParse(searchParams.get('module'));
  const module = parsedModule.success ? parsedModule.data : undefined;
  const sessions = useSessions({ module, limit: 200 });

  const needle = query.trim().toLowerCase();
  const visible = (sessions.data ?? []).filter(
    (session) =>
      !needle ||
      session.title.toLowerCase().includes(needle) ||
      session.lastMessagePreview.toLowerCase().includes(needle),
  );

  return (
    <>
      <Header
        icon={History}
        title="Interview History"
        description="Every conversation is saved locally. Open one to read the transcript or continue it."
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={module ?? ALL}
          onValueChange={(value) => {
            setSearchParams(value === ALL ? {} : { module: value }, { replace: true });
          }}
        >
          <TabsList aria-label="Filter by module">
            <TabsTrigger value={ALL}>All</TabsTrigger>
            {MODULE_IDS.map((id) => (
              <TabsTrigger key={id} value={id}>
                {MODULES[id].label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Search sessions"
            aria-label="Search sessions"
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardContent>
          {sessions.isPending ? (
            <LoadingIndicator variant="skeleton" rows={6} label="Loading history" />
          ) : sessions.error ? (
            <ErrorState
              variant="block"
              title="Could not load your history"
              error={sessions.error}
              onRetry={() => void sessions.refetch()}
            />
          ) : (
            <SessionList
              sessions={visible}
              showModule={!module}
              empty={
                needle ? (
                  <EmptyState
                    icon={SearchX}
                    title="No matching sessions"
                    description={`Nothing matches “${query.trim()}”.`}
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuery('');
                        }}
                      >
                        Clear search
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={History}
                    title={module ? `No ${MODULES[module].label} sessions yet` : 'No sessions yet'}
                    description="Start a conversation with the assistant and it will be saved here."
                    action={
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          openAssistantWithDraft(module ?? 'general', '');
                        }}
                      >
                        Start a session
                      </Button>
                    }
                  />
                )
              }
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
