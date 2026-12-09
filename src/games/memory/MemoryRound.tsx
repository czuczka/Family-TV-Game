import { useCallback } from 'react';
import { ChoiceCards } from '../../components/ChoiceCards';
import { Countdown } from '../../components/Countdown';
import { Explanation, RoundPanel } from '../../components/RoundPanel';
import { resolveAssetPath } from '../../services/assets';
import type { RoundViewProps } from '../types';

export function MemoryRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  getAsset,
  revealExtras,
}: RoundViewProps<'memory'>) {
  const scene = getAsset(question.sceneAssetId);
  const observing = !round.observationDone && !revealed;
  const endObservation = useCallback(() => dispatch({ type: 'END_OBSERVATION' }), [dispatch]);
  const correct = question.options.find((option) => option.id === question.correctOptionId);
  const picked = question.options.find((option) => option.id === round.selection[0]);

  const sceneImage = scene ? (
    <img src={resolveAssetPath(scene.path)} alt={scene.altHu} draggable={false} />
  ) : (
    <p className="canvas-message canvas-error">
      A kép most nem tölthető be. Ugorjátok át ezt a kört.
    </p>
  );

  let stage;
  if (observing) {
    stage = (
      <div className={`scene-frame ${paused ? 'is-covered' : ''}`} data-testid="memory-scene">
        {paused ? <p className="scene-cover">A kép szünet alatt takarásban marad.</p> : sceneImage}
      </div>
    );
  } else if (!revealed) {
    stage = (
      <div className="choice-stage">
        <ChoiceCards
          label="Válaszlehetőségek"
          choices={question.options.map((option) => ({ id: option.id, label: option.labelHu }))}
          selectedId={round.selection[0] ?? null}
          disabled={paused}
          onSelect={(optionId) => dispatch({ type: 'SELECT_OPTION', optionId })}
        />
      </div>
    );
  } else {
    stage = (
      <div className="scene-frame is-revealed" data-testid="memory-scene">
        {sceneImage}
      </div>
    );
  }

  return (
    <div className="game-board">
      {stage}
      {observing ? (
        <RoundPanel revealed={false} label="Figyeltél?" title="Figyeljetek!">
          {round.timer ? (
            <Countdown timer={round.timer} paused={paused} onExpire={endObservation} />
          ) : null}
          <p>{question.promptHu}</p>
          <p>A kép eltűnése után jön egy meglepetéskérdés.</p>
        </RoundPanel>
      ) : !revealed ? (
        <RoundPanel revealed={false} label="A kérdés" title={question.questionHu}>
          <p>Mondjátok hangosan, vagy jelöljétek meg a közös tippet!</p>
        </RoundPanel>
      ) : (
        <RoundPanel revealed label="A megfejtés" title={correct?.labelHu}>
          <p className="reveal-question">{question.questionHu}</p>
          {picked ? (
            <p className="group-answer">
              {picked.id === question.correctOptionId ? '✓' : '✗'} A ti tippetek:{' '}
              <strong>{picked.labelHu}</strong>
            </p>
          ) : null}
          <Explanation text={question.explanationHu} />
          {revealExtras}
        </RoundPanel>
      )}
    </div>
  );
}
