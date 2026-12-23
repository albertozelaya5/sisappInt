import { History, Sparkles } from 'lucide-react';
import { Header } from '@renderer/components/layout/header';
import { Button } from '@renderer/components/ui/button';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { RecentConversationsCard } from '@renderer/features/conversations/components/recent-conversations-card';
import { ModuleQuickAccess } from '@renderer/features/dashboard/components/module-quick-access';
import {
  RecentCodingProblemsCard,
  RecentPracticeSessionsCard,
} from '@renderer/features/dashboard/components/recent-activity-cards';
import { UsageStatsCard } from '@renderer/features/dashboard/components/usage-stats-card';
import { ProviderStatusCard } from '@renderer/features/providers/components/provider-status-card';
import { useSettings } from '@renderer/features/settings/settings-queries';
import { UI_LOCALE } from '@renderer/lib/format';
import { MODULES } from '@shared/contracts/modules';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const settings = useSettings();
  const name = settings.data?.displayName.trim();
  const today = new Date().toLocaleDateString(UI_LOCALE, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="grid gap-8">
      <Header
        title={name ? `${greeting()}, ${name}` : greeting()}
        description={`${today} · Pick a module to practice, or ask the assistant to plan your preparation.`}
        actions={
          <Button
            onClick={() => {
              openAssistantWithDraft('general', '');
            }}
          >
            <Sparkles aria-hidden /> Ask the assistant
          </Button>
        }
        className="mb-0"
      />

      <ModuleQuickAccess />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <RecentPracticeSessionsCard />
          <RecentConversationsCard
            title="Recent conversations"
            description="Your latest chats across all modules."
            empty={{
              icon: History,
              title: 'No conversations yet',
              description: 'Conversations with the assistant are saved here automatically.',
              action: (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    openAssistantWithDraft('general', MODULES.general.starters[0] ?? '');
                  }}
                >
                  Start a conversation
                </Button>
              ),
            }}
          />
          <RecentCodingProblemsCard />
        </div>
        <div className="grid min-w-0 gap-5">
          <ProviderStatusCard />
          <UsageStatsCard />
        </div>
      </div>
    </div>
  );
}
