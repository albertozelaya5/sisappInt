import { ArrowRight, MessageSquarePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Header } from '@renderer/components/layout/header';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { RecentConversationsCard } from '@renderer/features/conversations/components/recent-conversations-card';
import { StartPracticeButton } from '@renderer/features/interviews/components/start-practice-button';
import { MODULES, type ModuleId } from '@shared/contracts/modules';
import { MODULE_ICONS } from '../module-icons';

interface ModulePageProps {
  moduleId: Exclude<ModuleId, 'general'>;
  /** Extra guidance specific to this module, shown under the starters. */
  note?: string;
  /** Module-specific sections rendered below the shared ones. */
  children?: ReactNode;
}

/**
 * Shared layout for every practice module: what it does, one-click starters that
 * prefill the assistant, and the module's own conversation history.
 */
export function ModulePage({ moduleId, note, children }: ModulePageProps) {
  const module = MODULES[moduleId];
  const Icon = MODULE_ICONS[moduleId];

  return (
    <>
      <Header
        icon={Icon}
        title={module.label}
        description={module.summary}
        actions={
          <>
            <StartPracticeButton module={moduleId} />
            <Button
              onClick={() => {
                openAssistantWithDraft(moduleId, '');
              }}
            >
              <MessageSquarePlus aria-hidden /> New conversation
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Start with a prompt</CardTitle>
              <CardDescription>
                Opens the assistant with the prompt ready to edit. Nothing is sent until you press
                Enter.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid gap-2">
            {module.starters.map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => {
                  openAssistantWithDraft(moduleId, starter);
                }}
                className="group flex items-center gap-3 rounded-lg border bg-background/40 px-3.5 py-3 text-left text-sm transition-colors outline-none hover:border-input hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex-1">{starter.split('\n')[0]}</span>
                <ArrowRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden
                />
              </button>
            ))}
            {note && <p className="mt-1 text-[13px] text-muted-foreground">{note}</p>}
          </CardContent>
        </Card>

        <RecentConversationsCard
          title="Conversations in this module"
          module={moduleId}
          limit={6}
          viewAllHref={`/history?module=${moduleId}`}
          empty={{
            icon: Icon,
            title: 'No conversations yet',
            description: 'Your conversations in this module will appear here.',
            action: (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  openAssistantWithDraft(moduleId, '');
                }}
              >
                Start the first one
              </Button>
            ),
          }}
        />
      </div>

      {children && <div className="mt-5 grid gap-5">{children}</div>}
    </>
  );
}
