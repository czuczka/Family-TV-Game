import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePreferences } from '../app/preferencesContext';
import { displaySeconds, isTimerExpired, remainingMs, type TimerState } from '../engine/timer';

type CountdownProps = Readonly<{
  timer: TimerState;
  paused: boolean;
  onExpire: () => void;
  label?: string;
}>;

const TICK_MS = 200;

/** Shows remaining time from wall-clock timestamps and calls `onExpire` exactly once. */
export function Countdown({ timer, paused, onExpire, label = 'Hátralévő idő' }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());
  const expiredRef = useRef(false);
  const { audio } = usePreferences();
  const running = timer.runningSince !== null && !paused;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running || expiredRef.current || !isTimerExpired(timer, now)) return;
    expiredRef.current = true;
    onExpire();
  }, [now, onExpire, running, timer]);

  const effectiveNow = running ? Math.max(now, timer.runningSince ?? now) : now;
  const seconds = displaySeconds(timer, effectiveNow);
  const lastTick = useRef<number | null>(null);

  useEffect(() => {
    // Audible last three seconds; only while the clock really runs, once per second.
    if (!running || seconds > 3 || seconds < 1 || lastTick.current === seconds) return;
    lastTick.current = seconds;
    audio.play('tick');
  }, [audio, running, seconds]);

  const fraction = timer.durationMs > 0 ? remainingMs(timer, effectiveNow) / timer.durationMs : 0;

  return (
    <div
      className={`countdown ${seconds <= 3 ? 'is-ending' : ''}`}
      role="timer"
      aria-label={`${label}: ${seconds} másodperc`}
      style={{ '--countdown-fraction': fraction } as CSSProperties}
    >
      <strong aria-hidden="true">{seconds}</strong>
      <span aria-hidden="true">mp</span>
      <i aria-hidden="true" />
    </div>
  );
}
