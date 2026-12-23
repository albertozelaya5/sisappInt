import { useEffect, useState } from 'react';

/**
 * Simple stopwatch for answers: toggling it on starts the clock; toggling off
 * writes the elapsed seconds back through `onStop` so they can be saved with the answer.
 */
export function useAnswerTimer(onStop: (seconds: number) => void) {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setElapsedMs((ms) => ms + 1_000);
    }, 1_000);
    return () => {
      clearInterval(interval);
    };
  }, [running]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      onStop(Math.max(0, Math.floor(elapsedMs / 1000)));
    } else {
      setElapsedMs(0);
      setRunning(true);
    }
  };

  return { running, elapsedMs, toggle };
}
