import { createSession, sessionReducer } from '../../src/engine/session';
import { loadSession, saveSession } from '../../src/services/sessionStorage';
import { findQuestion, makeSettings, pixelQuestions, sessionFor } from './helpers';

describe('session storage', () => {
  beforeEach(() => localStorage.clear());

  it('restores an active session safely paused', () => {
    let state = createSession(makeSettings(), pixelQuestions, 42, 'stored-session');
    state = sessionReducer(state, { type: 'START_ROUND' });
    expect(saveSession(state)).toBe(true);

    const restored = loadSession();
    expect(restored?.phase).toBe('challenge');
    expect(restored?.paused).toBe(true);
  });

  it('discards corrupt session data without crashing', () => {
    localStorage.setItem('csaladi-vetelkedo.session.v1', '{not-json');

    expect(loadSession()).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('discards a save whose rounds do not match its schedule', () => {
    const state = createSession(makeSettings(), pixelQuestions, 42, 'broken');
    saveSession({ ...state, rounds: state.rounds.slice(1) });
    expect(loadSession()).toBeNull();
  });

  it('loads Milestone 1 Pixeltipp saves that predate mixed sessions', () => {
    const state = createSession(makeSettings(), pixelQuestions, 42, 'older-session');
    const olderData = JSON.parse(JSON.stringify(state)) as {
      settings: Record<string, unknown>;
      rounds: Array<Record<string, unknown>>;
    };
    delete olderData.settings.gameIds;
    delete olderData.settings.difficulty;
    delete olderData.settings.roundCount;
    for (const round of olderData.rounds) {
      for (const key of [
        'guess',
        'guessAccepted',
        'gameId',
        'choices',
        'selection',
        'observationDone',
        'timer',
      ]) {
        delete round[key];
      }
    }
    localStorage.setItem('csaladi-vetelkedo.session.v1', JSON.stringify(olderData));

    const restored = loadSession();
    expect(restored?.rounds[0].guess).toBeNull();
    expect(restored?.rounds[0].guessAccepted).toBe(false);
    expect(restored?.rounds[0].gameId).toBe('pixel');
    expect(restored?.settings.gameIds).toEqual(['pixel']);
    expect(restored?.settings.roundCount).toBe(5);
  });

  it('restores an observation timer with its remaining time, never still running', () => {
    let state = sessionFor(findQuestion('memory', 'memory-kert'));
    state = sessionReducer(state, { type: 'START_ROUND', now: 0 });
    // Frozen on page hide: 4 seconds observed.
    saveSession(sessionReducer(state, { type: 'PAUSE', now: 4_000 }));
    expect(loadSession()?.rounds[0].timer).toEqual({
      durationMs: 15_000,
      elapsedMs: 4_000,
      runningSince: null,
    });

    // Not frozen (crash): the timer resumes paused without counting the time away.
    saveSession(state);
    const restored = loadSession();
    expect(restored?.paused).toBe(true);
    expect(restored?.rounds[0].timer?.runningSince).toBeNull();
  });
});
