import { fireEvent, render, screen } from '@testing-library/react';
import { SessionScreen } from '../../src/app/SessionScreen';
import { questionsOf } from '../../src/content/catalog';
import { pickFreePlayQuestion } from '../../src/engine/scheduler';
import {
  createSession,
  getScore,
  sessionReducer,
  type SessionAction,
  type SessionState,
} from '../../src/engine/session';
import { loadSession, saveSession } from '../../src/services/sessionStorage';
import { makeSettings, questions, teamSettings } from './helpers';

const freeSettings = makeSettings({ playMode: 'free', gameIds: ['rebus', 'object'] });
const rebus = questionsOf(questions, 'rebus');

const step = (state: SessionState, ...actions: SessionAction[]) =>
  actions.reduce(sessionReducer, state);

function playNext(state: SessionState, gameId: 'rebus' | 'object', replay = false) {
  const question = pickFreePlayQuestion(
    questions,
    { ...state.settings, seed: state.seed },
    gameId,
    state.schedule,
    replay,
  );
  if (!question) throw new Error('no question');
  return step(state, { type: 'PLAY_GAME', question, replay });
}

function renderSession(state: SessionState, dispatch: (action: SessionAction) => void = () => {}) {
  return render(
    <SessionScreen state={state} dispatch={dispatch} onExit={() => {}} onPlayAgain={() => {}} />,
  );
}

describe('free play engine', () => {
  it('starts in the game picker with no fixed schedule', () => {
    const state = createSession(freeSettings, questions, 5, 'free');
    expect(state.phase).toBe('pick');
    expect(state.schedule).toEqual([]);
    expect(step(state, { type: 'START_ROUND' }, { type: 'REVEAL' })).toEqual(state);
  });

  it('plays the chosen game and returns to the picker after each round', () => {
    let state = playNext(createSession(freeSettings, questions, 5, 'free'), 'rebus');
    expect(state.phase).toBe('intro');
    expect(state.rounds[0].gameId).toBe('rebus');

    state = step(state, { type: 'START_ROUND' }, { type: 'REVEAL' }, { type: 'NEXT_ROUND' });
    expect(state.phase).toBe('pick');
    state = playNext(state, 'rebus');
    expect(state.currentRoundIndex).toBe(1);
    expect(new Set(state.schedule).size).toBe(2);

    state = step(state, { type: 'SKIP_ROUND' });
    expect(state.phase).toBe('pick');
  });

  it('never repeats a question unless the host explicitly chooses replay', () => {
    let state = createSession(freeSettings, questions, 9, 'free');
    for (let index = 0; index < rebus.length; index += 1) {
      state = step(playNext(state, 'rebus'), { type: 'SKIP_ROUND' });
    }
    expect(new Set(state.schedule).size).toBe(rebus.length);
    expect(
      pickFreePlayQuestion(questions, { ...freeSettings, seed: 9 }, 'rebus', state.schedule),
    ).toBeNull();

    const repeated = rebus.find((question) => question.id === state.schedule[0])!;
    expect(step(state, { type: 'PLAY_GAME', question: repeated })).toBe(state);

    const replayed = playNext(state, 'rebus', true);
    expect(replayed.phase).toBe('intro');
    expect(replayed.schedule.at(-1)).not.toBe(state.schedule.at(-1));
  });

  it('keys awards by round position, so a replayed question can be scored again', () => {
    const settings = { ...teamSettings, playMode: 'free' as const, gameIds: ['rebus' as const] };
    const question = rebus[0];
    const award = { type: 'AWARD_POINTS', recipientId: 'team-one', points: 100 } as const;
    const round: SessionAction[] = [
      { type: 'START_ROUND' },
      { type: 'REVEAL' },
      { type: 'OPEN_SCORING' },
      award,
      { type: 'NEXT_ROUND' },
    ];
    let state = createSession(settings, questions, 3, 'replay');
    state = step(state, { type: 'PLAY_GAME', question }, ...round);
    state = step(state, { type: 'PLAY_GAME', question, replay: true }, ...round);
    expect(getScore(state, 'team-one')).toBe(200);
  });

  it('rejects games that were not selected for the session', () => {
    const state = createSession(freeSettings, questions, 5, 'free');
    const pixel = questionsOf(questions, 'pixel')[0];
    expect(step(state, { type: 'PLAY_GAME', question: pixel })).toBe(state);
  });

  it('finishes from the picker into the summary', () => {
    let state = playNext(createSession(freeSettings, questions, 5, 'free'), 'object');
    state = step(state, { type: 'START_ROUND' }, { type: 'REVEAL' }, { type: 'NEXT_ROUND' });
    state = step(state, { type: 'FINISH_SESSION', completedAt: '2026-12-09T20:00:00.000Z' });
    expect(state.phase).toBe('summary');
    expect(state.completedAt).toBe('2026-12-09T20:00:00.000Z');
  });

  it('saves and restores a session waiting in the picker without pausing it', () => {
    localStorage.clear();
    const state = createSession(freeSettings, questions, 5, 'free');
    saveSession(state);
    const restored = loadSession();
    expect(restored?.phase).toBe('pick');
    expect(restored?.paused).toBe(false);
    expect(restored?.settings.playMode).toBe('free');
  });
});

describe('free play picker screen', () => {
  it('lists the selected games and starts a round for the chosen one', () => {
    const dispatch = vi.fn();
    renderSession(createSession(freeSettings, questions, 5, 'free'), dispatch);
    expect(screen.getByRole('heading', { name: 'Melyik játék jöjjön?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pixeltipp/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Képbeszéd/ }));
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'PLAY_GAME', replay: false }),
    );
    const action = dispatch.mock.calls[0][0] as Extract<SessionAction, { type: 'PLAY_GAME' }>;
    expect(action.question.gameId).toBe('rebus');
  });

  it('offers an explicit replay once a game has run out', () => {
    let state = createSession(freeSettings, questions, 2, 'free');
    for (let index = 0; index < rebus.length; index += 1) {
      state = step(playNext(state, 'rebus'), { type: 'SKIP_ROUND' });
    }
    const dispatch = vi.fn();
    renderSession(state, dispatch);
    const tile = screen.getByRole('button', { name: /Képbeszéd/ });
    expect(tile).toHaveTextContent('Elfogyott · Újrajátszás');
    fireEvent.click(tile);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ replay: true }));
  });

  it('ends free play through the finish button', () => {
    const dispatch = vi.fn();
    renderSession(createSession(freeSettings, questions, 5, 'free'), dispatch);
    fireEvent.click(screen.getByRole('button', { name: 'Játék befejezése' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'FINISH_SESSION' });
  });

  it('labels the round header and the next button for free play', () => {
    const state = step(
      playNext(createSession(freeSettings, questions, 5, 'free'), 'object'),
      { type: 'START_ROUND' },
      { type: 'REVEAL' },
    );
    renderSession(state);
    expect(screen.getByText('1. kör · Szabad játék')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Következő játék' })).toBeInTheDocument();
  });
});
