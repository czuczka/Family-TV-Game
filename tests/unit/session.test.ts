import { pixelQuestions } from '../../src/content/pixelContent';
import {
  createSession,
  getScore,
  sessionReducer,
  type SessionSettings,
} from '../../src/engine/session';

const teamSettings: SessionSettings = {
  mode: 'teams',
  scoringEnabled: true,
  participants: [
    { id: 'team-one', name: '1. csapat', color: '#ffd447' },
    { id: 'team-two', name: '2. csapat', color: '#65e0c2' },
  ],
};

describe('sessionReducer', () => {
  it('progresses pixel stages without passing the final challenge stage', () => {
    let state = createSession(teamSettings, pixelQuestions, 10, 'test-session');
    state = sessionReducer(state, { type: 'START_ROUND' });

    for (let index = 0; index < 8; index += 1) {
      state = sessionReducer(state, { type: 'ADVANCE_STAGE', stageCount: 6 });
    }

    expect(state.rounds[0].stageIndex).toBe(5);
    expect(state.phase).toBe('challenge');
  });

  it('does not apply the same recipient award twice in one round and supports undo', () => {
    let state = createSession(teamSettings, pixelQuestions, 10, 'test-session');
    state = sessionReducer(state, { type: 'START_ROUND' });
    state = sessionReducer(state, { type: 'REVEAL' });
    state = sessionReducer(state, { type: 'OPEN_SCORING' });
    state = sessionReducer(state, { type: 'AWARD_POINTS', recipientId: 'team-one', points: 100 });
    state = sessionReducer(state, { type: 'AWARD_POINTS', recipientId: 'team-one', points: 100 });

    expect(state.awards).toHaveLength(1);
    expect(getScore(state, 'team-one')).toBe(100);

    state = sessionReducer(state, { type: 'UNDO_LAST_AWARD' });
    expect(state.awards).toHaveLength(0);
    expect(getScore(state, 'team-one')).toBe(0);
  });

  it('records guesses and reveals only an accepted guess', () => {
    let state = createSession(teamSettings, pixelQuestions, 10, 'test-session');
    state = sessionReducer(state, { type: 'START_ROUND' });
    state = sessionReducer(state, {
      type: 'SUBMIT_GUESS',
      guess: 'rossz tipp',
      accepted: false,
    });

    expect(state.phase).toBe('challenge');
    expect(state.rounds[0].guess).toBe('rossz tipp');
    expect(state.rounds[0].guessAccepted).toBe(false);

    state = sessionReducer(state, {
      type: 'SUBMIT_GUESS',
      guess: 'bicigli',
      accepted: true,
    });
    expect(state.phase).toBe('reveal');
    expect(state.rounds[0].guessAccepted).toBe(true);
  });

  it('completes exactly five rounds and reaches the summary', () => {
    let state = createSession(teamSettings, pixelQuestions, 10, 'test-session');

    for (let round = 0; round < 5; round += 1) {
      state = sessionReducer(state, { type: 'START_ROUND' });
      state = sessionReducer(state, { type: 'REVEAL' });
      state = sessionReducer(state, {
        type: 'NEXT_ROUND',
        completedAt: '2026-11-21T20:00:00.000Z',
      });
    }

    expect(state.phase).toBe('summary');
    expect(state.rounds.every((item) => item.completed)).toBe(true);
    expect(state.currentRoundIndex).toBe(4);
  });

  it('skips a round without awarding points', () => {
    const initial = createSession(teamSettings, pixelQuestions, 10, 'test-session');
    const skipped = sessionReducer(initial, { type: 'SKIP_ROUND' });

    expect(skipped.rounds[0].skipped).toBe(true);
    expect(skipped.currentRoundIndex).toBe(1);
    expect(skipped.awards).toHaveLength(0);
  });
});
