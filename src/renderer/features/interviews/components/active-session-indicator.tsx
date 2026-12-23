import { Square } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Button } from '@renderer/components/ui/button';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import { MODULES } from '@shared/contracts/modules';
import { useInterviewSession, useUpdateInterviewSession } from '../interviews-queries';
import { ElapsedTime } from './elapsed-time';

/** Top-bar pill for the running practice session: title, timer and End. */
export function ActiveSessionIndicator() {
  const activeId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const setActive = useInterviewSessionStore((state) => state.setActiveInterviewSession);
  const session = useInterviewSession(activeId);
  const update = useUpdateInterviewSession();

  // The stored id can outlive its record (deleted, or completed elsewhere).
  const stale = session.isError || (session.data !== undefined && session.data.status !== 'active');
  useEffect(() => {
    if (activeId && stale) setActive(null);
  }, [activeId, stale, setActive]);

  if (!activeId || !session.data || stale) return null;
  const data = session.data;

  return (
    <div className="flex h-7 items-center gap-2 rounded-md border border-primary/40 bg-primary/10 pr-1 pl-2.5 text-xs">
      <span className="relative flex size-2" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2 rounded-full bg-primary" />
      </span>
      <Link
        to={MODULES[data.module].path}
        className="max-w-48 truncate font-medium hover:underline"
        title={data.title}
      >
        {data.title}
      </Link>
      <ElapsedTime startedAt={data.startedAt} />
      <Tooltip content="End practice session">
        <Button
          size="sm"
          variant="ghost"
          className="h-5 px-1.5 text-xs"
          disabled={update.isPending}
          onClick={() => {
            update.mutate({ id: data.id, status: 'completed' });
          }}
        >
          <Square className="size-3 fill-current" aria-hidden /> End
        </Button>
      </Tooltip>
    </div>
  );
}
