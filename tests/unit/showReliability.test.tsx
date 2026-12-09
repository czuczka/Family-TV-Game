import { act, fireEvent, render, screen } from '@testing-library/react';
import { useReducer } from 'react';
import { App } from '../../src/app/App';
import { ErrorBoundary } from '../../src/app/ErrorBoundary';
import { HomeScreen } from '../../src/app/HomeScreen';
import { PreferencesProvider } from '../../src/app/PreferencesProvider';
import { SessionScreen } from '../../src/app/SessionScreen';
import { GameWheel } from '../../src/components/GameWheel';
import { createSession, sessionReducer, type SessionState } from '../../src/engine/session';
import type { AudioEngine } from '../../src/services/audio';
import { saveSession } from '../../src/services/sessionStorage';
import { makeSettings, pixelQuestions, teamSettings } from './helpers';

const SESSION_KEY = 'csaladi-vetelkedo.session.v1';

function mockAudio() {
  return {
    supported: true,
    unlock: vi.fn(),
    play: vi.fn(),
    stopAll: vi.fn(),
    setVolume: vi.fn(),
    setEnabled: vi.fn(),
    activeCount: () => 0,
  } satisfies AudioEngine;
}

function Harness({ initial, settleMs }: Readonly<{ initial: SessionState; settleMs?: number }>) {
  const [state, dispatch] = useReducer(sessionReducer, initial);
  return (
    <>
      <SessionScreen
        state={state}
        dispatch={dispatch}
        onExit={() => {}}
        onPlayAgain={() => {}}
        settleMs={settleMs}
      />
      <output data-testid="phase">{`${state.currentRoundIndex}:${state.phase}`}</output>
    </>
  );
}

function renderShow(initial: SessionState, audio = mockAudio(), settleMs?: number) {
  render(
    <PreferencesProvider audio={audio}>
      <Harness initial={initial} settleMs={settleMs} />
    </PreferencesProvider>,
  );
  return audio;
}

const phase = () => screen.getByTestId('phase').textContent;

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe('rapid input guard', () => {
  it('ignores a second click that lands on the button that replaced the first one', () => {
    vi.useFakeTimers();
    renderShow(createSession(makeSettings(), pixelQuestions, 3, 'rapid'));

    fireEvent.click(screen.getByRole('button', { name: 'Kezdődhet' }));
    expect(phase()).toBe('0:challenge');
    fireEvent.click(screen.getByRole('button', { name: 'Megoldás' }));
    expect(phase()).toBe('0:challenge');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Megoldás' }));
    expect(phase()).toBe('0:reveal');
    // The double click's second half would skip straight past the reveal.
    fireEvent.click(screen.getByRole('button', { name: 'Következő kör' }));
    expect(phase()).toBe('0:reveal');
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Következő kör' }));
    expect(phase()).toBe('1:intro');
  });

  it('ignores held-down keys and shortcuts while typing', () => {
    renderShow(createSession(makeSettings(), pixelQuestions, 3, 'keys'), mockAudio(), 0);
    fireEvent.keyDown(window, { code: 'Space', key: ' ', repeat: true });
    expect(phase()).toBe('0:intro');
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(phase()).toBe('0:challenge');

    const input = screen.getByRole('textbox', { name: /Írjátok be a tippet/ });
    fireEvent.keyDown(input, { code: 'Space', key: ' ' });
    fireEvent.keyDown(input, { key: 'm' });
    expect(phase()).toBe('0:challenge');
    expect(screen.getByRole('button', { name: 'Némítás (M)' })).toBeInTheDocument();
  });
});

describe('sound cues', () => {
  it('plays cues on transitions and stops audio whenever the round step changes', () => {
    const audio = renderShow(
      createSession(makeSettings(), pixelQuestions, 3, 'cues'),
      mockAudio(),
      0,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Kezdődhet' }));
    expect(audio.play).toHaveBeenLastCalledWith('start');
    expect(audio.stopAll).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Megoldás' }));
    expect(audio.play).toHaveBeenLastCalledWith('reveal');
    expect(audio.stopAll).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Szünet' }));
    expect(audio.stopAll).toHaveBeenCalledTimes(3);
  });

  it('M toggles mute and the choice persists', () => {
    const audio = renderShow(createSession(makeSettings(), pixelQuestions, 3, 'mute'));
    fireEvent.keyDown(window, { key: 'm' });
    expect(audio.setEnabled).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button', { name: 'Hang bekapcsolása (M)' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('csaladi-vetelkedo.preferences.v1')!)).toMatchObject({
      soundEnabled: false,
    });
  });

  it('plays the award cue and the final fanfare', () => {
    const state = sessionReducer(
      createSession(
        { ...teamSettings, gameIds: ['pixel'], roundCount: 1 },
        pixelQuestions,
        3,
        'award',
      ),
      { type: 'START_ROUND' },
    );
    const audio = renderShow(sessionReducer(state, { type: 'REVEAL' }), mockAudio(), 0);
    fireEvent.click(screen.getByRole('button', { name: 'Pontozás' }));
    fireEvent.click(screen.getAllByRole('button', { name: '+100' })[0]);
    expect(audio.play).toHaveBeenLastCalledWith('award');
    fireEvent.click(screen.getByRole('button', { name: 'Eredmények' }));
    expect(audio.play).toHaveBeenLastCalledWith('fanfare');
    expect(screen.getByText('Győztes: 1. csapat')).toBeInTheDocument();
  });
});

describe('final summary', () => {
  it('announces a tie and ranks every participant', () => {
    let state = createSession(
      { ...teamSettings, gameIds: ['pixel'], roundCount: 1 },
      pixelQuestions,
      3,
      'tie',
    );
    state = [
      { type: 'START_ROUND' } as const,
      { type: 'REVEAL' } as const,
      { type: 'OPEN_SCORING' } as const,
      { type: 'AWARD_POINTS', recipientId: 'team-one', points: 50 } as const,
      { type: 'AWARD_POINTS', recipientId: 'team-two', points: 50 } as const,
      { type: 'NEXT_ROUND' } as const,
    ].reduce(sessionReducer, state);
    renderShow(state);
    expect(screen.getByText('Holtverseny: 1. csapat, 2. csapat')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Végeredmény' }).children).toHaveLength(2);
  });
});

describe('game wheel', () => {
  it('always lands on the scheduled game and shows only that game without motion', () => {
    const { rerender } = render(
      <GameWheel gameIds={['pixel', 'sort', 'truth']} targetGameId="sort" spinKey={4} animate />,
    );
    const wheel = screen.getByTestId('game-wheel');
    expect(wheel).toHaveAttribute('aria-hidden', 'true');
    expect(wheel.querySelector('.game-wheel-reel')?.lastElementChild?.textContent).toBe('🔢');

    rerender(
      <GameWheel
        gameIds={['pixel', 'sort', 'truth']}
        targetGameId="sort"
        spinKey={4}
        animate={false}
      />,
    );
    expect(screen.getByTestId('game-wheel').textContent).toBe('🔢');
  });
});

describe('abandon confirmation', () => {
  it('asks before a new game replaces a paused one, but not otherwise', () => {
    const onStart = vi.fn();
    const { rerender } = render(<HomeScreen onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: 'Játék indítása' }));
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(<HomeScreen canResume onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: 'Játék indítása' }));
    const dialog = screen.getByRole('dialog', { name: 'Új játékot kezdtek?' });
    expect(screen.getByRole('button', { name: 'Mégsem' })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onStart).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Játék indítása' }));
    fireEvent.click(screen.getByRole('button', { name: 'Új játék' }));
    expect(onStart).toHaveBeenCalledTimes(2);
  });
});

describe('saved data safety', () => {
  const corruptions: Array<[string, (save: Record<string, unknown>) => unknown]> = [
    ['not JSON', () => '{"schemaVersion":1,'],
    ['a future version', (save) => ({ ...save, schemaVersion: 2 })],
    ['a wrong phase', (save) => ({ ...save, phase: 'bonus' })],
    ['an out-of-range round', (save) => ({ ...save, currentRoundIndex: 99 })],
    ['missing rounds', (save) => ({ ...save, rounds: null })],
    ['an unknown question', (save) => ({ ...save, schedule: ['nope'], rounds: [] })],
    ['a plain array', () => []],
  ];

  it.each(corruptions)('starts on the home screen from %s', (_label, corrupt) => {
    const state = sessionReducer(createSession(makeSettings(), pixelQuestions, 3, 'corrupt'), {
      type: 'START_ROUND',
    });
    const save = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    const value = corrupt(save);
    localStorage.setItem(SESSION_KEY, typeof value === 'string' ? value : JSON.stringify(value));

    render(<App audio={mockAudio()} />);
    expect(
      screen.getByRole('heading', { level: 1, name: /A Nagy Családi Vetélkedő/ }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Folytatás' })).toBeNull();
  });

  it('resumes a scoring-phase save paused, and does not offer a finished game', () => {
    let state = createSession(
      { ...teamSettings, gameIds: ['pixel'], roundCount: 2 },
      pixelQuestions,
      3,
      'scoring',
    );
    state = [
      { type: 'START_ROUND' } as const,
      { type: 'REVEAL' } as const,
      { type: 'OPEN_SCORING' } as const,
    ].reduce(sessionReducer, state);
    saveSession(state);
    const { unmount } = render(<App audio={mockAudio()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Folytatás' }));
    expect(screen.getByRole('dialog', { name: 'A játék szünetel' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '1. csapat' })).toBeInTheDocument();
    unmount();

    saveSession({ ...state, phase: 'summary', completedAt: '2026-12-09T20:00:00.000Z' });
    render(<App audio={mockAudio()} />);
    expect(screen.queryByRole('button', { name: 'Folytatás' })).toBeNull();
  });

  it('shows a recovery card instead of crashing on a render error', () => {
    const onReset = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken(): never {
      throw new Error('bad save');
    }
    render(
      <ErrorBoundary onReset={onReset}>
        <Broken />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Vissza a főképernyőre' }));
    expect(onReset).toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});
