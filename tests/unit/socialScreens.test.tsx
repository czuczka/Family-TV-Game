import { fireEvent, render, screen, within } from '@testing-library/react';
import { useReducer } from 'react';
import { SessionScreen } from '../../src/app/SessionScreen';
import { SetupScreen } from '../../src/app/SetupScreen';
import type { Question } from '../../src/content/schemas';
import {
  createSession,
  sessionReducer,
  type SessionSettings,
  type SessionState,
} from '../../src/engine/session';
import { findQuestion, makeSettings, teamSettings } from './helpers';

function Harness({ initial }: Readonly<{ initial: SessionState }>) {
  const [state, dispatch] = useReducer(sessionReducer, initial);
  return (
    <SessionScreen
      state={state}
      dispatch={dispatch}
      onExit={() => {}}
      onPlayAgain={() => {}}
      settleMs={0}
    />
  );
}

function play(question: Question, settings: SessionSettings = makeSettings()) {
  const state = createSession(
    { ...settings, gameIds: [question.gameId], roundCount: 1 },
    [question],
    1,
    `ui-${question.id}`,
  );
  render(<Harness initial={state} />);
  fireEvent.click(screen.getByRole('button', { name: 'Kezdődhet' }));
}

const guess = (text: string) => {
  fireEvent.change(screen.getByLabelText('Elhangzott tipp'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Ellenőrzés' }));
};

describe('Mit mondana a többség? screen', () => {
  const question = findQuestion('survey', 'survey-cipo');

  it('keeps the board covered and the guess box free of autocomplete or pickers', () => {
    play(question);
    const input = screen.getByLabelText('Elhangzott tipp');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).not.toHaveAttribute('list');
    expect(document.querySelector('datalist, select')).toBeNull();
    for (const answer of question.answers) {
      expect(screen.queryByText(answer.labelHu)).toBeNull();
    }
    expect(screen.getAllByLabelText('Rejtett válasz')).toHaveLength(question.answers.length);
    expect(screen.getByText(/Játékhoz összeállított válaszok/)).toBeInTheDocument();
  });

  it('uncovers a matched alias, flags duplicates and offers a strike for misses', () => {
    play(question);
    guess('kő');
    expect(within(screen.getByRole('list', { name: 'Válaszfal' })).getByText('Kavics'));
    expect(screen.getAllByLabelText('Rejtett válasz')).toHaveLength(question.answers.length - 1);

    guess('KAVICS');
    expect(screen.getByText(/Ez már fent van a táblán/)).toBeInTheDocument();

    guess('zokni');
    expect(screen.getByText(/„zokni” nincs a táblán/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '✗ Hiba' }));
    expect(screen.getByLabelText('Hibák: 1 / 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mutasd az összeset!' }));
    expect(screen.getAllByText('nem hangzott el')).toHaveLength(question.answers.length - 1);
  });

  it('suggests the found board points for the active team when scoring', () => {
    play(question, teamSettings);
    fireEvent.click(screen.getByRole('button', { name: '2. csapat' }));
    guess('pók');
    fireEvent.click(screen.getByRole('button', { name: 'Mutasd az összeset!' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pontozás' }));

    const row = screen.getByRole('group', { name: '2. csapat' });
    fireEvent.click(within(row).getByRole('button', { name: /\+25 táblapont/ }));
    expect(within(row).getByText('✓ +25 pont')).toBeInTheDocument();
    expect(screen.getByLabelText('Pontállás')).toHaveTextContent('2. csapat 25');
  });
});

describe('Ki tud többet? screen', () => {
  it('runs competitive bidding to a confirmed target and counts answers', () => {
    play(findQuestion('auction', 'auction-piros'), teamSettings);
    expect(screen.getByText(/1\. csapat/, { selector: '.auction-turn strong' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eggyel több' }));
    fireEvent.click(screen.getByRole('button', { name: 'Licit: 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Passz' }));
    expect(screen.getByText('2 jó válasz')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Indulhat az idő!' }));
    expect(screen.getByRole('timer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+1 jó válasz' }));
    fireEvent.change(screen.getByLabelText('Elhangzott válasz (nem kötelező)'), {
      target: { value: 'eper' },
    });
    fireEvent.click(screen.getByRole('button', { name: '+1 felírva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Teljesítve!' }));

    expect(screen.getByRole('heading', { name: 'Sikerült!' })).toBeInTheDocument();
    expect(screen.getByText('eper')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pontozás' }));
    const winner = screen.getByRole('group', { name: '1. csapat' });
    expect(within(winner).getByRole('button', { name: /\+100 sikeres vállalás/ }));
  });
});

describe('Kire illik leginkább? screen', () => {
  it('never offers scoring and lets the host note a tie', () => {
    play(findQuestion('family_vote', 'vote-palacsinta'), teamSettings);
    fireEvent.click(screen.getByRole('button', { name: '3, 2, 1!' }));
    expect(screen.getByRole('status')).toHaveTextContent('3');
    fireEvent.click(screen.getByRole('button', { name: 'Mindenki mutatott' }));

    expect(screen.queryByRole('button', { name: 'Pontozás' })).toBeNull();
    expect(screen.getByText('Ez a kör nem változtat a pontokon.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Döntetlen' }));
    expect(screen.getByText(/Döntetlen – többen is nyertek/)).toBeInTheDocument();
    expect(screen.getByLabelText('Pontállás')).toHaveTextContent('1. csapat 0');
    fireEvent.click(screen.getByRole('button', { name: 'Eredmények' }));
    expect(screen.getByRole('heading', { name: 'Szép játék volt!' })).toBeInTheDocument();
  });
});

describe('Generációk csatája screen', () => {
  it('shows the era badge and keeps the answer hidden until reveal', () => {
    const question = findQuestion('generations', 'gen-kazetta');
    play(question);
    expect(screen.getByText('Retró')).toBeInTheDocument();
    expect(screen.queryByText(question.answerHu)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Megoldás' }));
    expect(screen.getByRole('heading', { name: question.answerHu })).toBeInTheDocument();
  });
});

describe('SetupScreen roster', () => {
  it('starts an individual, scored session with edited player names', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: /^Egyéni/ }));
    fireEvent.change(screen.getByLabelText('1. játékos neve'), { target: { value: 'Mama' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Új játékos' }));
    fireEvent.click(screen.getByRole('button', { name: '2. játékos törlése' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));

    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'individual',
        scoringEnabled: true,
        participants: [
          { id: 'player-1', name: 'Mama', color: '#ffd447' },
          { id: 'player-2', name: '3. játékos', color: '#65e0c2' },
          { id: 'player-3', name: '4. játékos', color: '#ff8fab' },
        ],
      }),
    );
  });

  it('allows two to four teams and drops scoring in cooperative mode', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: /^Csapatok/ }));
    expect(screen.queryByRole('button', { name: /törlése$/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '+ Új csapat' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Új csapat' }));
    expect(screen.queryByRole('button', { name: '+ Új csapat' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Közös játék/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'cooperative', scoringEnabled: false, participants: [] }),
    );
  });
});
