import type { FormEvent } from 'react';
import { RoundPanel } from '../../components/RoundPanel';
import type { SessionAction } from '../../engine/session';
import { getPixelStages } from '../controls';
import type { RoundViewProps } from '../types';
import { isAcceptedPixelGuess } from './guessMatcher';
import { PixelCanvas } from './PixelCanvas';

const SUGGESTED_POINTS = [100, 80, 60, 40, 20, 10];

export function PixelRound({
  question,
  round,
  revealed,
  dispatch,
  getAsset,
  revealExtras,
  scoringEnabled,
}: RoundViewProps<'pixel'> & Readonly<{ scoringEnabled: boolean }>) {
  const asset = getAsset(question.imageAssetId);
  const stages = getPixelStages(question);
  const suggestedPoints = SUGGESTED_POINTS[round.stageIndex] ?? 10;

  return (
    <div className="game-board">
      <PixelCanvas
        assetPath={asset?.path ?? ''}
        neutralAltHu={asset?.altHu ?? 'Pixeltipp kép'}
        answerHu={question.answerHu}
        stageWidth={stages[round.stageIndex]}
        revealed={revealed}
      />

      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={question.answerHu}>
          {question.categoryHu ? <p className="category-chip">{question.categoryHu}</p> : null}
          <p className="reveal-note">
            {scoringEnabled
              ? `Javasolt érték ezen a szinten: ${suggestedPoints} pont`
              : 'Szép találat! A következő kört ti indítjátok.'}
          </p>
          {round.guessAccepted && round.guess ? (
            <p className="accepted-guess">
              Elfogadott tipp: <strong>„{round.guess}”</strong>
            </p>
          ) : null}
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Pixeltipp" title={question.promptHu}>
          <p>Beszéljétek meg hangosan, majd kérjetek élesebb képet vagy fedjétek fel a választ.</p>
          <GuessForm
            answerHu={question.answerHu}
            aliasesHu={question.aliasesHu}
            round={round}
            dispatch={dispatch}
          />
          <div className="stage-meter">
            <span>Részletesség</span>
            <strong>
              {round.stageIndex + 1} / {stages.length}
            </strong>
            <div aria-hidden="true">
              {stages.map((stage, index) => (
                <i className={index <= round.stageIndex ? 'is-active' : ''} key={stage} />
              ))}
            </div>
          </div>
        </RoundPanel>
      )}
    </div>
  );
}

function GuessForm({
  answerHu,
  aliasesHu,
  round,
  dispatch,
}: Readonly<{
  answerHu: string;
  aliasesHu: readonly string[];
  round: RoundViewProps<'pixel'>['round'];
  dispatch: (action: SessionAction) => void;
}>) {
  const submitGuess = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem('pixel-guess');
    if (!(input instanceof HTMLInputElement)) return;
    const guess = input.value.trim();
    if (!guess) return;

    dispatch({
      type: 'SUBMIT_GUESS',
      guess,
      accepted: isAcceptedPixelGuess(guess, [answerHu, ...aliasesHu]),
    });
    input.select();
  };

  return (
    <form className="guess-form" onSubmit={submitGuess}>
      <label htmlFor="pixel-guess">Írjátok be a tippet, ha szeretnétek</label>
      <div className="guess-row">
        <input
          id="pixel-guess"
          name="pixel-guess"
          type="text"
          maxLength={80}
          autoComplete="off"
          placeholder="Például: bicikli"
          aria-describedby={round.guess && !round.guessAccepted ? 'guess-feedback' : undefined}
        />
        <button type="submit">Tipp</button>
      </div>
      {round.guess && !round.guessAccepted ? (
        <p className="guess-feedback" id="guess-feedback" role="status">
          Ez még nem talált. Próbáljátok újra, vagy kérjetek élesebb képet!
        </p>
      ) : null}
    </form>
  );
}
