import { Outlet, useLocation } from 'react-router';
import { moduleForPath } from '@renderer/app/navigation';
import { TooltipProvider } from '@renderer/components/ui/tooltip';
import { AssistantPanel } from '@renderer/features/assistant/components/assistant-panel';
import { useApplyTheme } from '@renderer/features/settings/theme';
import { useGlobalShortcuts } from '@renderer/hooks/use-global-shortcuts';
import { useMediaQuery } from '@renderer/hooks/use-media-query';
import { useUiStore } from '@renderer/stores/ui-store';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/**
 * Sidebar | page (top bar + content) | assistant panel.
 * On wide windows the panel docks beside the page; on narrower ones it overlays it.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const assistantOpen = useUiStore((state) => state.assistantOpen);
  const setAssistantOpen = useUiStore((state) => state.setAssistantOpen);
  // Dock when the page keeps at least ~640px next to the sidebar and the 400px panel.
  const docked = useMediaQuery('(min-width: 1200px)');
  const module = moduleForPath(pathname);

  useApplyTheme();
  useGlobalShortcuts();

  const closeAssistant = () => {
    setAssistantOpen(false);
  };

  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={200}>
      <div className="flex h-full overflow-hidden">
        <Sidebar />

        <div className="relative flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-6xl px-8 py-8">
              <Outlet />
            </div>
          </main>

          {assistantOpen && !docked && (
            <>
              <div
                className="absolute inset-0 z-30 bg-black/40 motion-safe:animate-fade-in"
                onClick={closeAssistant}
                aria-hidden
              />
              <AssistantPanel
                module={module}
                onClose={closeAssistant}
                className="absolute top-0 right-0 bottom-0 z-40 shadow-2xl motion-safe:animate-slide-in-right"
              />
            </>
          )}
        </div>

        {assistantOpen && docked && (
          <AssistantPanel
            module={module}
            onClose={closeAssistant}
            className="motion-safe:animate-slide-in-right"
          />
        )}
      </div>
    </TooltipProvider>
  );
}
