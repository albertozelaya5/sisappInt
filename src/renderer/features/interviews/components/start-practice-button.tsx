import { Timer } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { UI_LOCALE } from '@renderer/lib/format';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import { MODULES, type ModuleId } from '@shared/contracts/modules';
import { useInterviewSession, useStartInterviewSession } from '../interviews-queries';

/** Starts a timed practice session; conversations started during it are grouped under it. */
export function StartPracticeButton({ module }: { module: ModuleId }) {
  const activeId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const active = useInterviewSession(activeId);
  const start = useStartInterviewSession();
  const runningHere = active.data?.status === 'active' && active.data.module === module;

  return (
    <Tooltip
      content={
        active.data?.status === 'active' && !runningHere
          ? 'Ends the session in progress and starts a new one'
          : 'Times the session and groups its conversations'
      }
    >
      <Button
        variant="outline"
        disabled={start.isPending || runningHere}
        onClick={() => {
          const date = new Date().toLocaleDateString(UI_LOCALE, { month: 'short', day: 'numeric' });
          start.mutate(
            { module, title: `${MODULES[module].label} · ${date}` },
            {
              onSuccess: () => {
                openAssistantWithDraft(module, '');
              },
            },
          );
        }}
      >
        <Timer aria-hidden /> {runningHere ? 'Session in progress' : 'Start practice session'}
      </Button>
    </Tooltip>
  );
}
