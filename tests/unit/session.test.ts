import {
  createSession,
  getScore,
  InsufficientContentError,
  sessionReducer,
} from '../../src/engine/session';
import {
  findQuestion,
  makeSettings,
  pixelQuestions,
  questions,
  sessionFor,
  teamSettings,
} from './helpers';

const findAny = (id: string) => questions.find((question) => question.id === id)!;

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
    state = sessionReducer(state, { type: 'SUBMIT_GUESS', guess: 'rossz tipp', accepted: false });

    expect(state.phase).toBe('challenge');
    expect(state.rounds[0].guess).toBe('rossz tipp');
    expect(state.rounds[0].guessAccepted).toBe(false);

    state = sessionReducer(state, { type: 'SUBMIT_GUESS', guess: 'bicigli', accepted: true });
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

  it('skips a round without awarding points, from intro or challenge', () => {
    const initial = createSession(teamSettings, pixelQuestions, 10, 'test-session');
    const skipped = sessionReducer(initial, { type: 'SKIP_ROUND' });

    expect(skipped.rounds[0].skipped).toBe(true);
    expect(skipped.currentRoundIndex).toBe(1);
    expect(skipped.awards).toHaveLength(0);

    const started = sessionReducer(skipped, { type: 'START_ROUND' });
    const skippedAgain = sessionReducer(started, { type: 'SKIP_ROUND' });
    expect(skippedAgain.rounds[1].skipped).toBe(true);
    expect(skippedAgain.phase).toBe('intro');
  });

  it('skipping the last round finishes the session', () => {
    let state = createSession(makeSettings({ roundCount: 2 }), pixelQuestions, 3, 'skip-end');
    state = sessionReducer(state, { type: 'SKIP_ROUND' });
    state = sessionReducer(state, { type: 'SKIP_ROUND' });
    expect(state.phase).toBe('summary');
  });

  it('builds a mixed session of the requested length with per-game round state', () => {
    const state = createSession(
      makeSettings({ gameIds: ['memory', 'sort', 'compare', 'truth', 'pixel'], roundCount: 10 }),
      questions,
      1,
      'mixed',
    );
    expect(state.schedule).toHaveLength(10);
    expect(state.settings.roundCount).toBe(10);
    for (const round of state.rounds) {
      expect(findAny(round.questionId).gameId).toBe(round.gameId);
      expect(round.timer === null).toBe(round.gameId !== 'memory');
    }
  });

  it('refuses to create a session without any eligible question', () => {
    expect(() =>
      createSession(
        makeSettings({ gameIds: ['survey'] }),
        questions.filter((question) => question.gameId !== 'survey'),
        1,
        'empty',
      ),
    ).toThrow(InsufficientContentError);
  });
});

describe('Figyeltél? round', () => {
  const question = findQuestion('memory', 'memory-piknik');

  it('starts the observation timer only when the round starts', () => {
    const intro = sessionFor(question);
    expect(intro.rounds[0].timer).toEqual({ durationMs: 15_000, elapsedMs: 0, runningSince: null });

    const started = sessionReducer(intro, { type: 'START_ROUND', now: 1_000 });
    expect(started.rounds[0].timer?.runningSince).toBe(1_000);
    expect(started.rounds[0].observationDone).toBe(false);
  });

  it('pausing freezes the remaining observation time instead of granting extra time', () => {
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND', now: 0 });
    state = sessionReducer(state, { type: 'PAUSE', now: 6_000 });
    expect(state.rounds[0].timer).toEqual({
      durationMs: 15_000,
      elapsedMs: 6_000,
      runningSince: null,
    });

    // A long family discussion while paused does not count as observation time either way.
    state = sessionReducer(state, { type: 'RESUME', now: 600_000 });
    expect(state.rounds[0].timer?.runningSince).toBe(600_000);
    expect(state.rounds[0].timer?.elapsedMs).toBe(6_000);
  });

  it('cannot select or reveal while the scene is still being observed', () => {
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND', now: 0 });
    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'sziv' });
    state = sessionReducer(state, { type: 'REVEAL' });
    expect(state.rounds[0].selection).toEqual([]);
    expect(state.phase).toBe('challenge');
  });

  it('ends observation exactly once, then accepts an answer and reveals', () => {
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND', now: 0 });
    state = sessionReducer(state, { type: 'END_OBSERVATION', now: 15_000 });
    const again = sessionReducer(state, { type: 'END_OBSERVATION', now: 16_000 });
    expect(again).toBe(state);
    expect(state.rounds[0].observationDone).toBe(true);
    expect(state.rounds[0].timer?.runningSince).toBeNull();

    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'not-an-option' });
    expect(state.rounds[0].selection).toEqual([]);
    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'sziv' });
    expect(state.rounds[0].selection).toEqual(['sziv']);
    state = sessionReducer(state, { type: 'REVEAL' });
    expect(state.phase).toBe('reveal');
  });

  it('does not restart observation after resuming in the question step', () => {
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND', now: 0 });
    state = sessionReducer(state, { type: 'END_OBSERVATION', now: 3_000 });
    state = sessionReducer(state, { type: 'PAUSE', now: 4_000 });
    state = sessionReducer(state, { type: 'RESUME', now: 5_000 });
    expect(state.rounds[0].timer?.runningSince).toBeNull();
    expect(state.rounds[0].observationDone).toBe(true);
  });
});

describe('Rakd sorrendbe! round', () => {
  const question = findQuestion('sort', 'sort-honapok');

  it('picks stable item IDs once each, with undo and reset', () => {
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND' });
    expect([...state.rounds[0].choices].sort()).toEqual([
      'aprilis',
      'augusztus',
      'december',
      'januar',
    ]);

    state = sessionReducer(state, { type: 'SORT_PICK', itemId: 'januar' });
    state = sessionReducer(state, { type: 'SORT_PICK', itemId: 'januar' });
    state = sessionReducer(state, { type: 'SORT_PICK', itemId: 'ismeretlen' });
    state = sessionReducer(state, { type: 'SORT_PICK', itemId: 'december' });
    expect(state.rounds[0].selection).toEqual(['januar', 'december']);

    state = sessionReducer(state, { type: 'SORT_UNDO' });
    expect(state.rounds[0].selection).toEqual(['januar']);
    state = sessionReducer(state, { type: 'SORT_RESET' });
    expect(state.rounds[0].selection).toEqual([]);
  });
});

describe('choice rounds', () => {
  it('toggles a single compare selection including equality', () => {
    const question = findQuestion('compare', 'compare-pokok-hangyak');
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND' });
    expect(state.rounds[0].choices).toEqual(['left', 'equal', 'right']);

    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'equal' });
    expect(state.rounds[0].selection).toEqual(['equal']);
    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'equal' });
    expect(state.rounds[0].selection).toEqual([]);
  });

  it('ignores selections while paused', () => {
    const question = findQuestion('truth', 'truth-polip');
    let state = sessionReducer(sessionFor(question), { type: 'START_ROUND' });
    state = sessionReducer(state, { type: 'PAUSE' });
    state = sessionReducer(state, { type: 'SELECT_OPTION', optionId: 'true' });
    expect(state.rounds[0].selection).toEqual([]);
  });
});
