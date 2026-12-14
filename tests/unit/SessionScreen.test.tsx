import { act, fireEvent, render, screen } from '@testing-library/react';
import { SessionScreen } from '../../src/app/SessionScreen';
import { Countdown } from '../../src/components/Countdown';
import { catalog } from '../../src/content/catalog';
import {
  createSession,
  sessionReducer,
  type SessionAction,
  type SessionState,
} from '../../src/engine/session';
import { createTimer, startTimer } from '../../src/engine/timer';
import { articleFor, elativeSuffix } from '../../src/games/format';
import { findQuestion, makeSettings, pixelQuestions, sessionFor } from './helpers';

function renderSession(state: SessionState, dispatch: (action: SessionAction) => void = () => {}) {
  return render(
    <SessionScreen state={state} dispatch={dispatch} onExit={() => {}} onPlayAgain={() => {}} />,
  );
}

const step = (state: SessionState, ...actions: SessionAction[]) =>
  actions.reduce(sessionReducer, state);

describe('SessionScreen — Pixeltipp', () => {
  it('does not expose the answer before reveal, then shows it clearly', () => {
    const challenge = step(createSession(makeSettings(), pixelQuestions, 11, 'screen-test'), {
      type: 'START_ROUND',
    });
    const answer = pixelQuestions.find(
      (question) => question.id === challenge.schedule[0],
    )!.answerHu;

    const { rerender } = renderSession(challenge);
    expect(screen.queryByText(answer)).not.toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName('Fénykép a Pixeltipp játékhoz');

    rerender(
      <SessionScreen
        state={step(challenge, { type: 'REVEAL' })}
        dispatch={() => {}}
        onExit={() => {}}
        onPlayAgain={() => {}}
      />,
    );
    expect(screen.getByRole('heading', { name: answer })).toBeInTheDocument();
  });

  it('submits a forgiving text guess', () => {
    const dispatch = vi.fn();
    const challenge = step(createSession(makeSettings(), pixelQuestions, 11, 'guess-test'), {
      type: 'START_ROUND',
    });
    const question = pixelQuestions.find((item) => item.id === challenge.schedule[0])!;

    renderSession(challenge, dispatch);
    const input = screen.getByRole('textbox', { name: /Írjátok be a tippet/ });
    const guess = question.answerHu.toLocaleLowerCase('hu-HU');
    fireEvent.change(input, { target: { value: guess } });
    fireEvent.submit(input.closest('form')!);

    expect(dispatch).toHaveBeenCalledWith({ type: 'SUBMIT_GUESS', guess, accepted: true });
  });
});

describe('SessionScreen — Figyeltél?', () => {
  const question = findQuestion('memory', 'memory-piknik');
  const observing = step(sessionFor(question), { type: 'START_ROUND', now: Date.now() });

  it('shows the scene but neither the question nor the options while observing', () => {
    renderSession(observing);
    expect(screen.getByRole('img', { name: /Fénykép a Figyeltél/ })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(screen.queryByText(question.questionHu)).not.toBeInTheDocument();
    for (const option of question.options) {
      expect(screen.queryByText(option.labelHu)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Megoldás' })).not.toBeInTheDocument();
  });

  it('hides the scene completely before the question appears', () => {
    renderSession(step(observing, { type: 'END_OBSERVATION' }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByTestId('memory-scene')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: question.questionHu })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Szív alakú/ })).toBeInTheDocument();
    expect(screen.queryByText(/Helyes/)).not.toBeInTheDocument();
  });

  it('covers the scene while paused so there is no extra study time', () => {
    renderSession(step(observing, { type: 'PAUSE' }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText(/takarásban marad/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'A játék szünetel' })).toBeInTheDocument();
  });

  it('reveals the answer together with the original scene and the group pick', () => {
    renderSession(
      step(
        observing,
        { type: 'END_OBSERVATION' },
        { type: 'SELECT_OPTION', optionId: 'kerek' },
        { type: 'REVEAL' },
      ),
    );
    expect(screen.getByRole('heading', { name: 'Szív alakú' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Fénykép a Figyeltél/ })).toBeInTheDocument();
    expect(screen.getByText(/A ti tippetek/)).toHaveTextContent('✗ A ti tippetek: Kerek');
  });
});

describe('SessionScreen — no answer leaks in knowledge rounds', () => {
  it('Rakd sorrendbe! hides values until reveal, then shows the order', () => {
    const question = findQuestion('sort', 'sort-idotartamok');
    const challenge = step(sessionFor(question), { type: 'START_ROUND' });
    const { unmount } = renderSession(challenge);
    expect(screen.queryByText('10 080 perc')).not.toBeInTheDocument();
    expect(screen.queryByText(question.explanationHu!)).not.toBeInTheDocument();
    unmount();

    renderSession(
      step(
        challenge,
        { type: 'SORT_PICK', itemId: 'perc' },
        { type: 'SORT_PICK', itemId: 'ora' },
        { type: 'SORT_PICK', itemId: 'nap' },
        { type: 'SORT_PICK', itemId: 'het' },
        { type: 'REVEAL' },
      ),
    );
    expect(screen.getByRole('heading', { name: 'Pontos sorrend!' })).toBeInTheDocument();
    expect(screen.getByText('10 080 perc')).toBeInTheDocument();
    expect(screen.getAllByText('✓ Eltaláltátok')).toHaveLength(4);
  });

  it('Több vagy kevesebb? reveals equal values only after reveal', () => {
    const question = findQuestion('compare', 'compare-pokok-hangyak');
    const challenge = step(sessionFor(question), { type: 'START_ROUND' });
    const { unmount } = renderSession(challenge);
    expect(screen.getByRole('button', { name: /Ugyanannyi/ })).toBeInTheDocument();
    expect(screen.queryByText(/24 láb/)).not.toBeInTheDocument();
    unmount();

    renderSession(step(challenge, { type: 'REVEAL' }));
    expect(screen.getByRole('heading', { name: 'Ugyanannyi!' })).toBeInTheDocument();
    expect(screen.getByText('3 × 8 = 24 láb')).toBeInTheDocument();
    expect(screen.getByText('4 × 6 = 24 láb')).toBeInTheDocument();
  });

  it('Igaz vagy kamu? keeps verdict, explanation and sources for the reveal', () => {
    const question = findQuestion('truth', 'truth-pok-rovar');
    const challenge = step(sessionFor(question), { type: 'START_ROUND' });
    const { unmount } = renderSession(challenge);
    expect(screen.getByText(`„${question.claimHu}”`)).toBeInTheDocument();
    expect(screen.queryByText(question.explanationHu!)).not.toBeInTheDocument();
    expect(screen.queryByText(/Források/)).not.toBeInTheDocument();
    expect(screen.queryByText(/✓/)).not.toBeInTheDocument();
    unmount();

    renderSession(step(challenge, { type: 'REVEAL' }));
    expect(screen.getByRole('heading', { name: 'Kamu!' })).toBeInTheDocument();
    expect(screen.getByText(question.explanationHu!)).toBeInTheDocument();
    expect(screen.getByText(/Források/)).toBeInTheDocument();
  });

  it('every playable question renders its challenge and reveal without crashing', () => {
    for (const question of catalog.questions) {
      const challenge = step(
        sessionFor(question),
        { type: 'START_ROUND' },
        { type: 'END_OBSERVATION' },
      );
      const { unmount } = renderSession(challenge);
      unmount();
      // An auction ends through its own result rather than a plain reveal.
      const reveal: SessionAction[] =
        question.gameId === 'auction'
          ? [{ type: 'AUCTION_START' }, { type: 'AUCTION_FINISH' }]
          : [{ type: 'REVEAL' }];
      const revealed = renderSession(step(challenge, ...reveal));
      expect(document.querySelector('.round-panel.is-revealed'), question.id).not.toBeNull();
      revealed.unmount();
    }
  }, 60_000);
});

describe('SessionScreen — keyboard and summary', () => {
  it('Space follows the game-specific primary action', () => {
    const dispatch = vi.fn();
    const question = findQuestion('memory', 'memory-kert');
    renderSession(step(sessionFor(question), { type: 'START_ROUND' }), dispatch);
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'END_OBSERVATION' });
  });

  it('summarises the games that were played', () => {
    let state = sessionFor(findQuestion('truth', 'truth-polip'));
    state = step(state, { type: 'START_ROUND' }, { type: 'REVEAL' }, { type: 'NEXT_ROUND' });
    renderSession(state);
    expect(screen.getByText('1 kört játszottatok végig együtt.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Lejátszott játékok' })).toHaveTextContent(
      'Igaz vagy kamu?',
    );
  });

  it('uses the correct Hungarian article before round counts', () => {
    expect(articleFor(5)).toBe('az');
    expect(articleFor(10)).toBe('a');
    expect(articleFor(15)).toBe('a');
    expect(articleFor(20)).toBe('a');
    const suffixes = [1, 3, 5, 6, 8, 10, 15, 16, 20, 30, 40, 100, 1000].map(
      (count) => `${count}-${elativeSuffix(count)}`,
    );
    expect(suffixes).toEqual([
      '1-ből',
      '3-ból',
      '5-ből',
      '6-ból',
      '8-ból',
      '10-ből',
      '15-ből',
      '16-ból',
      '20-ból',
      '30-ból',
      '40-ből',
      '100-ból',
      '1000-ből',
    ]);
  });
});

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => vi.useRealTimers());

  it('expires exactly once on a fake clock', () => {
    const onExpire = vi.fn();
    render(
      <Countdown timer={startTimer(createTimer(5_000), 0)} paused={false} onExpire={onExpire} />,
    );
    expect(screen.getByRole('timer')).toHaveAccessibleName('Hátralévő idő: 5 másodperc');

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByRole('timer')).toHaveAccessibleName('Hátralévő idő: 3 másodperc');
    expect(onExpire).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3_200);
    });
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('does not tick or expire while paused', () => {
    const onExpire = vi.fn();
    render(
      <Countdown
        timer={{ durationMs: 5_000, elapsedMs: 4_000, runningSince: null }}
        paused
        onExpire={onExpire}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onExpire).not.toHaveBeenCalled();
    expect(screen.getByRole('timer')).toHaveAccessibleName('Hátralévő idő: 1 másodperc');
  });
});
