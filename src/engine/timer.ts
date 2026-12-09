/**
 * Serializable, drift-resistant countdown. Elapsed time is measured from wall-clock timestamps
 * supplied by the caller (never by counting ticks), so the reducer stays pure and tests can use a
 * fake clock. A paused timer stores only accumulated elapsed time.
 */
export type TimerState = Readonly<{
  durationMs: number;
  elapsedMs: number;
  /** Wall-clock start of the current running stretch; `null` while paused or stopped. */
  runningSince: number | null;
}>;

export function createTimer(durationMs: number): TimerState {
  return { durationMs: Math.max(0, durationMs), elapsedMs: 0, runningSince: null };
}

export function elapsedMs(timer: TimerState, now: number): number {
  const running = timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince);
  return Math.min(timer.durationMs, timer.elapsedMs + running);
}

export function remainingMs(timer: TimerState, now: number): number {
  return Math.max(0, timer.durationMs - elapsedMs(timer, now));
}

export function isTimerExpired(timer: TimerState, now: number): boolean {
  return remainingMs(timer, now) <= 0;
}

export function isTimerRunning(timer: TimerState): boolean {
  return timer.runningSince !== null;
}

export function startTimer(timer: TimerState, now: number): TimerState {
  if (timer.runningSince !== null || timer.elapsedMs >= timer.durationMs) return timer;
  return { ...timer, runningSince: now };
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  if (timer.runningSince === null) return timer;
  return { ...timer, elapsedMs: elapsedMs(timer, now), runningSince: null };
}

/** Whole seconds shown to players; rounds up so `0` appears only once time has truly run out. */
export function displaySeconds(timer: TimerState, now: number): number {
  return Math.ceil(remainingMs(timer, now) / 1000);
}
