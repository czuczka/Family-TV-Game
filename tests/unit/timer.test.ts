import {
  createTimer,
  displaySeconds,
  elapsedMs,
  isTimerExpired,
  pauseTimer,
  remainingMs,
  startTimer,
} from '../../src/engine/timer';

describe('elapsed-time timer', () => {
  it('measures wall-clock time rather than counting ticks', () => {
    const timer = startTimer(createTimer(15_000), 1_000);
    expect(remainingMs(timer, 1_000)).toBe(15_000);
    expect(remainingMs(timer, 7_250)).toBe(8_750);
    expect(displaySeconds(timer, 7_250)).toBe(9);
    expect(isTimerExpired(timer, 16_000)).toBe(true);
    expect(elapsedMs(timer, 99_000)).toBe(15_000);
  });

  it('pause and resume never add or remove observation time', () => {
    let timer = startTimer(createTimer(10_000), 0);
    timer = pauseTimer(timer, 4_000);
    expect(remainingMs(timer, 500_000)).toBe(6_000);

    timer = startTimer(timer, 500_000);
    expect(remainingMs(timer, 503_000)).toBe(3_000);
    expect(isTimerExpired(timer, 505_999)).toBe(false);
    expect(isTimerExpired(timer, 506_000)).toBe(true);
  });

  it('is idempotent for repeated start and pause calls', () => {
    const running = startTimer(createTimer(5_000), 100);
    expect(startTimer(running, 2_000)).toBe(running);
    const paused = pauseTimer(running, 1_100);
    expect(pauseTimer(paused, 3_000)).toBe(paused);
    const finished = pauseTimer(startTimer(paused, 0), 10_000);
    expect(startTimer(finished, 20_000)).toBe(finished);
  });
});
