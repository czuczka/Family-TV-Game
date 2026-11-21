import { fireEvent, render, screen } from '@testing-library/react';
import { SessionScreen } from '../../src/app/SessionScreen';
import { pixelQuestions } from '../../src/content/pixelContent';
import { createSession, sessionReducer } from '../../src/engine/session';

describe('SessionScreen', () => {
  it('does not expose the answer before reveal, then shows it clearly', () => {
    const initial = createSession(
      { mode: 'cooperative', scoringEnabled: false, participants: [] },
      pixelQuestions,
      11,
      'screen-test',
    );
    const challenge = sessionReducer(initial, { type: 'START_ROUND' });
    const answer = pixelQuestions.find(
      (question) => question.id === challenge.schedule[0],
    )?.answerHu;
    expect(answer).toBeDefined();

    const { rerender } = render(
      <SessionScreen
        state={challenge}
        dispatch={() => undefined}
        onExit={() => undefined}
        onPlayAgain={() => undefined}
      />,
    );
    expect(screen.queryByText(answer!)).not.toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName('Színes rajz a Pixeltipp játékhoz');

    const revealed = sessionReducer(challenge, { type: 'REVEAL' });
    rerender(
      <SessionScreen
        state={revealed}
        dispatch={() => undefined}
        onExit={() => undefined}
        onPlayAgain={() => undefined}
      />,
    );
    expect(screen.getByRole('heading', { name: answer })).toBeInTheDocument();
  });

  it('submits a forgiving text guess without exposing the answer in the field', () => {
    const dispatch = vi.fn();
    const initial = createSession(
      { mode: 'cooperative', scoringEnabled: false, participants: [] },
      pixelQuestions,
      11,
      'guess-test',
    );
    const challenge = sessionReducer(initial, { type: 'START_ROUND' });
    const question = pixelQuestions.find((item) => item.id === challenge.schedule[0]);
    expect(question).toBeDefined();

    render(
      <SessionScreen
        state={challenge}
        dispatch={dispatch}
        onExit={() => undefined}
        onPlayAgain={() => undefined}
      />,
    );
    const input = screen.getByRole('textbox', { name: /Írjátok be a tippet/ });
    fireEvent.change(input, { target: { value: question!.answerHu.toLocaleLowerCase('hu-HU') } });
    fireEvent.submit(input.closest('form')!);

    expect(dispatch).toHaveBeenCalledWith({
      type: 'SUBMIT_GUESS',
      guess: question!.answerHu.toLocaleLowerCase('hu-HU'),
      accepted: true,
    });
  });
});
