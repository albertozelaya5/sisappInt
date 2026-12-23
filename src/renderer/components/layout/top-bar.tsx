import { PanelRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { navItemForPath } from '@renderer/app/navigation';
import { Button } from '@renderer/components/ui/button';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { ActiveSessionIndicator } from '@renderer/features/interviews/components/active-session-indicator';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { cn } from '@renderer/lib/utils';
import { useUiStore } from '@renderer/stores/ui-store';

const STATE_STYLES = {
  ready: 'bg-success',
  'not-installed': 'bg-destructive',
  'signed-out': 'bg-warning',
  error: 'bg-destructive',
} as const;

export function TopBar() {
  const { pathname } = useLocation();
  const item = navItemForPath(pathname);
  const assistantOpen = useUiStore((state) => state.assistantOpen);
  const toggleAssistant = useUiStore((state) => state.toggleAssistant);
  const { provider, model, isPending, isReady } = useActiveProvider();

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b px-5">
      <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
        {item?.label ?? 'sisappInt'}
      </p>

      <ActiveSessionIndicator />

      {!isPending && (
        <Tooltip content={provider?.stateDetail ?? 'No AI provider selected'}>
          <Link
            to="/settings?tab=ai"
            className="inline-flex h-7 items-center gap-2 rounded-md border px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <span
              aria-hidden
              className={cn(
                'size-1.5 rounded-full',
                isReady
                  ? STATE_STYLES.ready
                  : STATE_STYLES[
                      provider?.state === 'ready' ? 'signed-out' : (provider?.state ?? 'error')
                    ],
              )}
            />
            {provider && isReady
              ? `${provider.label.split(' (')[0] ?? ''} · ${model?.label ?? ''}`
              : 'AI not connected'}
          </Link>
        </Tooltip>
      )}

      <Tooltip content={assistantOpen ? 'Hide assistant' : 'Show assistant'} shortcut="Ctrl J">
        <Button
          variant={assistantOpen ? 'secondary' : 'ghost'}
          size="sm"
          onClick={toggleAssistant}
          aria-pressed={assistantOpen}
        >
          <PanelRight /> Assistant
        </Button>
      </Tooltip>
    </div>
  );
}
