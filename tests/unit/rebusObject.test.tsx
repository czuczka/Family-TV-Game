import { fireEvent, render, screen } from '@testing-library/react';
import { SessionScreen } from '../../src/app/SessionScreen';
import { catalog } from '../../src/content/catalog';
import { sessionReducer, type SessionAction, type SessionState } from '../../src/engine/session';
import { getChallengeControls } from '../../src/games/controls';
import { findQuestion, sessionFor } from './helpers';

const step = (state: SessionState, ...actions: SessionAction[]) =>
  actions.reduce(sessionReducer, state);

function renderSession(state: SessionState, dispatch: (action: SessionAction) => void = () => {}) {
  return render(
    <SessionScreen state={state} dispatch={dispatch} onExit={() => {}} onPlayAgain={() => {}} />,
  );
}

describe('Képbeszéd', () => {
  const question = findQuestion('rebus', 'rebus-piroska');
  const challenge = step(sessionFor(question), { type: 'START_ROUND' });

  it('shows the picture clues but no answer, alias or hint before the host asks', () => {
    renderSession(challenge);
    expect(screen.getByRole('img', { name: 'farkas' })).toHaveTextContent('🐺');
    expect(screen.queryByText(question.answerHu)).not.toBeInTheDocument();
    for (const alias of question.aliasesHu) {
      expect(screen.queryByText(new RegExp(alias))).not.toBeInTheDocument();
    }
    expect(screen.queryByText(question.hintHu!)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Segítség' })).toBeEnabled();
  });

  it('shows the hint only after the host requests it, still without the answer', () => {
    const dispatch = vi.fn();
    const { rerender } = renderSession(challenge, dispatch);
    fireEvent.click(screen.getByRole('button', { name: 'Segítség' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SHOW_HINT' });

    const hinted = step(challenge, { type: 'SHOW_HINT' });
    rerender(
      <SessionScreen state={hinted} dispatch={dispatch} onExit={() => {}} onPlayAgain={() => {}} />,
    );
    expect(screen.getByText(question.hintHu!)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Segítség megadva' })).toBeDisabled();
    expect(screen.queryByText(question.answerHu)).not.toBeInTheDocument();
  });

  it('reveals the answer and accepted aliases only on the host reveal', () => {
    renderSession(step(challenge, { type: 'REVEAL' }));
    expect(screen.getByRole('heading', { name: question.answerHu })).toBeInTheDocument();
    expect(screen.getByText(question.aliasesHu.join(' · '))).toBeInTheDocument();
  });

  it('maps Space to the reveal, never to the hint', () => {
    expect(getChallengeControls(question, challenge.rounds[0]).spaceAction).toEqual({
      type: 'REVEAL',
    });
    const dispatch = vi.fn();
    renderSession(challenge, dispatch);
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'REVEAL' });
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'SHOW_HINT' });
  });

  it('never reveals by itself: hints and repeated hints keep the challenge open', () => {
    const state = step(challenge, { type: 'SHOW_HINT' }, { type: 'SHOW_HINT' });
    expect(state.phase).toBe('challenge');
    expect(state.rounds[0].hintShown).toBe(true);
    expect(step(sessionFor(question), { type: 'SHOW_HINT' }).rounds[0].hintShown).toBe(false);
  });

  it('only allows hints in hint games', () => {
    const truth = step(sessionFor(findQuestion('truth', 'truth-polip')), {
      type: 'START_ROUND',
    });
    expect(step(truth, { type: 'SHOW_HINT' }).rounds[0].hintShown).toBe(false);
  });
});

describe('Mire való ez?', () => {
  const question = findQuestion('object', 'object-almahamozo');
  const challenge = step(sessionFor(question), { type: 'START_ROUND' });

  it('shows the object with neutral alt text and no answer before reveal', () => {
    renderSession(challenge);
    expect(screen.getByRole('img')).toHaveAccessibleName('Egy ismeretlen tárgy fényképe');
    expect(screen.queryByText(question.answerHu)).not.toBeInTheDocument();
    expect(screen.queryByText(/almapucoló/)).not.toBeInTheDocument();
    expect(screen.queryByText(question.explanationHu!)).not.toBeInTheDocument();
  });

  it('reveals the purpose with the usage picture', () => {
    renderSession(step(challenge, { type: 'REVEAL' }));
    expect(screen.getByRole('heading', { name: question.answerHu })).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(`A megfejtés: ${question.answerHu}`);
    expect(screen.getByRole('img').getAttribute('src')).toContain('almahamozo-hasznalat.jpg');
    expect(screen.getByText(question.explanationHu!)).toBeInTheDocument();
  });

  it('falls back to a neutral notice with a skip button when the image fails', () => {
    const dispatch = vi.fn();
    renderSession(challenge, dispatch);
    fireEvent.error(screen.getByRole('img'));

    const fallback = screen.getByTestId('image-fallback');
    expect(fallback).toHaveTextContent('A kép most nem tölthető be.');
    expect(fallback).not.toHaveTextContent(/alma/i);
    fireEvent.click(screen.getAllByRole('button', { name: 'Kör kihagyása' })[0]);
    expect(dispatch).toHaveBeenCalledWith({ type: 'SKIP_ROUND' });
  });

  it('shows the fallback when the asset is missing from the manifest', () => {
    const broken = { ...catalog, getAsset: () => undefined };
    render(
      <SessionScreen
        state={challenge}
        dispatch={() => {}}
        onExit={() => {}}
        onPlayAgain={() => {}}
        content={broken}
      />,
    );
    expect(screen.getByTestId('image-fallback')).toBeInTheDocument();
    expect(screen.queryByText(question.answerHu)).not.toBeInTheDocument();
  });

  it('skips a round whose image is missing and moves on', () => {
    const skipped = step(challenge, { type: 'SKIP_ROUND' });
    expect(skipped.phase).toBe('summary');
    expect(skipped.rounds[0].skipped).toBe(true);
  });

  it('supports optional on-screen choices without leaking the correct one', () => {
    const withOptions = findQuestion('object', 'object-tojasszeletelo');
    let state = step(sessionFor(withOptions), { type: 'START_ROUND' });
    const { rerender } = renderSession(state);
    expect(screen.queryByText(/Helyes/)).not.toBeInTheDocument();

    state = step(state, { type: 'SELECT_OPTION', optionId: 'harfa' }, { type: 'REVEAL' });
    rerender(
      <SessionScreen state={state} dispatch={() => {}} onExit={() => {}} onPlayAgain={() => {}} />,
    );
    expect(screen.getByText('A ti tippetek:', { exact: false })).toHaveTextContent('✗');
  });
});
