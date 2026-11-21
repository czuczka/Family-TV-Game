import { render, screen } from '@testing-library/react';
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
});
