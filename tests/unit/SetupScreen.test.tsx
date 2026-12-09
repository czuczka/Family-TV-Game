import { fireEvent, render, screen } from '@testing-library/react';
import { SetupScreen } from '../../src/app/SetupScreen';
import { PLAYABLE_GAME_IDS } from '../../src/games/registry';
import { questions } from './helpers';

describe('SetupScreen', () => {
  it('starts a 15-round family session with all playable games by default', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);

    for (const name of [
      'Figyeltél?',
      'Rakd sorrendbe!',
      'Több vagy kevesebb?',
      'Igaz vagy kamu?',
      'Képbeszéd',
      'Mire való ez?',
      'Pixeltipp',
    ]) {
      expect(
        screen.getByRole('button', { name: new RegExp(name.replace('?', '\\?')) }),
      ).toHaveAttribute('aria-pressed', 'true');
    }
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({
        gameIds: PLAYABLE_GAME_IDS,
        difficulty: 'family',
        theme: 'all',
        playMode: 'mixed',
        roundCount: 15,
      }),
    );
  });

  it('cannot start without games and explains why', () => {
    render(<SetupScreen onBack={() => {}} onStart={() => {}} />);
    for (const button of screen.getAllByRole('button', { pressed: true })) {
      if (button.classList.contains('game-tile')) fireEvent.click(button);
    }
    expect(screen.getByRole('status')).toHaveTextContent('Válasszatok legalább egy játékot!');
    expect(screen.getByRole('button', { name: /^Játék indítása/ })).toBeDisabled();
  });

  it('offers a shorter session when the filter has too little content', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} questions={questions.slice(0, 3)} />);
    fireEvent.click(screen.getByRole('button', { name: /^5 kör/ }));

    expect(screen.getByRole('status')).toHaveTextContent(/csak 3 különböző kérdés/);
    fireEvent.click(screen.getByRole('button', { name: 'Játék indítása (3 kör)' }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ roundCount: 3 }));
  });

  it('applies difficulty to the per-game question counts', () => {
    render(<SetupScreen onBack={() => {}} onStart={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Gyerek/ }));
    const easy = questions.filter(
      (question) => question.gameId === 'truth' && question.difficulty === 'easy',
    ).length;
    expect(screen.getByRole('button', { name: /Igaz vagy kamu\?/ })).toHaveTextContent(
      `${easy} kérdés`,
    );
  });

  it('starts free play with no fixed length', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: 'Szabad játék' }));
    expect(screen.getByRole('status')).toHaveTextContent('Szabad játék');
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ playMode: 'free' }));
  });

  it('can narrow every game to Generációk-tagged questions', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: /Csak Generációk-kérdések/ }));
    const tagged = questions.filter(
      (question) => question.gameId === 'object' && question.tags.includes('generations'),
    ).length;
    expect(screen.getByRole('button', { name: /Mire való ez\?/ })).toHaveTextContent(
      `${tagged} kérdés`,
    );
    expect(screen.getByRole('button', { name: /^Pixeltipp/ })).toHaveTextContent(
      'Most nincs kérdés',
    );
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ theme: 'generations' }));
  });

  it('selects one game quickly via none-then-one', () => {
    const onStart = vi.fn();
    render(<SetupScreen onBack={() => {}} onStart={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: 'Egyik sem' }));
    fireEvent.click(screen.getByRole('button', { name: /^Képbeszéd/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Játék indítása/ }));
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ gameIds: ['rebus'] }));
  });
});
