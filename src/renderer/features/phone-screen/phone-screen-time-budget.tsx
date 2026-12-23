import { useEffect, useState } from 'react';
import { Button } from '@renderer/components/ui/button';
import { formatElapsed } from '@renderer/lib/format';

/**
 * Time budget shown in the workspace: remaining vs the target length of the screen.
 * "Wrap up now" asks the interviewer to close the loop, at any point during the screen.
 */
function PhoneScreenTimeBudget({
  startedAt,
  targetMinutes,
  onWrapUp,
}: {
  startedAt: string;
  targetMinutes: number;
  onWrapUp: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1_000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  const elapsedMs = now - Date.parse(startedAt);
  const totalMs = targetMinutes * 60_000;
  const remainingMs = Math.max(0, totalMs - elapsedMs);
  const isRunningOut = elapsedMs >= 0.8 * totalMs;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span
        className={isRunningOut ? 'text-warning' : 'font-mono text-muted-foreground tabular-nums'}
      >
        {`${formatElapsed(remainingMs / 1_000)} remaining of ${formatElapsed(totalMs / 1_000)} target`}
      </span>
      <Button size="sm" variant="ghost" disabled={remainingMs === 0} onClick={onWrapUp}>
        Wrap up now
      </Button>
    </div>
  );
}

export { PhoneScreenTimeBudget };
