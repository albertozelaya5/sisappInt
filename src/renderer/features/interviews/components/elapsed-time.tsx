import { useEffect, useState } from 'react';
import { formatElapsed } from '@renderer/lib/format';

/** Live mm:ss since `startedAt`, ticking every second. */
export function ElapsedTime({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1_000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <time className="font-mono tabular-nums" dateTime={startedAt}>
      {formatElapsed((now - Date.parse(startedAt)) / 1000)}
    </time>
  );
}
