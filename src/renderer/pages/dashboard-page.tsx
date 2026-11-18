import { CodeXml, History, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Header } from '@renderer/components/layout/header';
import { Button } from '@renderer/components/ui/button';
import { ModuleQuickAccess } from '@renderer/features/dashboard/components/module-quick-access';
import { UsageStatsCard } from '@renderer/features/dashboard/components/usage-stats-card';
import { ProviderStatusCard } from '@renderer/features/providers/components/provider-status-card';
import { RecentSessionsCard } from '@renderer/features/sessions/components/recent-sessions-card';
import { useSettings } from '@renderer/features/settings/settings-queries';
import { UI_LOCALE } from '@renderer/lib/format';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES } from '@shared/contracts/modules';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const settings = useSettings();
  const openAssistantWithDraft = useUiStore((state) => state.openAssistantWithDraft);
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
        <div className="grid gap-5">
          <RecentSessionsCard
            title="Recent sessions"
            description="Your latest conversations across all modules."
            empty={{
              icon: History,
              title: 'No sessions yet',
              description:
                'Conversations you have with the assistant are saved here automatically.',
              action: (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    openAssistantWithDraft('general', MODULES.general.starters[0] ?? '');
                  }}
                >
                  Start a session
                </Button>
              ),
            }}
          />
          <RecentSessionsCard
            title="Recent coding exercises"
            description="Problems and reviews from the Coding Assistant."
            module="coding"
            limit={4}
            viewAllHref="/history?module=coding"
            empty={{
              icon: CodeXml,
              title: 'No coding exercises yet',
              description: 'Ask for a problem in the Coding Assistant to start one.',
              action: (
                <Button size="sm" variant="outline" asChild>
                  <Link to={MODULES.coding.path}>Open Coding Assistant</Link>
                </Button>
              ),
            }}
          />
        </div>
        <div className="grid gap-5">
          <ProviderStatusCard />
          <UsageStatsCard />
        </div>
      </div>
    </div>
  );
}
