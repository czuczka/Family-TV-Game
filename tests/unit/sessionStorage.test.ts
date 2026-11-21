import { pixelQuestions } from '../../src/content/pixelContent';
import { createSession, sessionReducer } from '../../src/engine/session';
import { loadSession, saveSession } from '../../src/services/sessionStorage';

describe('session storage', () => {
  beforeEach(() => localStorage.clear());

  it('restores an active session safely paused', () => {
    let state = createSession(
      { mode: 'cooperative', scoringEnabled: false, participants: [] },
      pixelQuestions,
      42,
      'stored-session',
    );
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

  it('loads saves created before typed guesses were added', () => {
    const state = createSession(
      { mode: 'cooperative', scoringEnabled: false, participants: [] },
      pixelQuestions,
      42,
      'older-session',
    );
    const olderData = JSON.parse(JSON.stringify(state)) as {
      rounds: Array<Record<string, unknown>>;
    };
    for (const round of olderData.rounds) {
      delete round.guess;
      delete round.guessAccepted;
    }
    localStorage.setItem('csaladi-vetelkedo.session.v1', JSON.stringify(olderData));

    const restored = loadSession();
    expect(restored?.rounds[0].guess).toBeNull();
    expect(restored?.rounds[0].guessAccepted).toBe(false);
  });
});
