import { ChoiceCards } from '../../components/ChoiceCards';
import { Explanation, RoundPanel, SourceList } from '../../components/RoundPanel';
import { resolveAssetPath } from '../../services/assets';
import type { RoundViewProps } from '../types';

const TRUTH_CHOICES = [
  { id: 'true', label: 'Igaz' },
  { id: 'false', label: 'Kamu' },
] as const;

export function TruthRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  getAsset,
  revealExtras,
}: RoundViewProps<'truth'>) {
  const asset = question.assetId ? getAsset(question.assetId) : undefined;
  const correctId = question.isTrue ? 'true' : 'false';

  return (
    <div className="game-board">
      <div className="truth-stage">
        <blockquote className="claim-card">
          {asset ? <img src={resolveAssetPath(asset.path)} alt={asset.altHu} /> : null}
          <p>„{question.claimHu}”</p>
          {revealed ? (
            <span className={`truth-stamp ${question.isTrue ? 'is-true' : 'is-false'}`}>
              {question.isTrue ? '✓ Igaz' : '✗ Kamu'}
            </span>
          ) : null}
        </blockquote>
        <ChoiceCards
          className="truth-choices"
          label="Igaz vagy kamu?"
          choices={TRUTH_CHOICES}
          selectedId={round.selection[0] ?? null}
          correctId={revealed ? correctId : undefined}
          disabled={paused}
          onSelect={(optionId) => dispatch({ type: 'SELECT_OPTION', optionId })}
        />
      </div>
      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={question.isTrue ? 'Igaz!' : 'Kamu!'}>
          <Explanation text={question.explanationHu} />
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Igaz vagy kamu?" title="Mit gondoltok?">
          <p>{question.promptHu}</p>
          <p>Szavazzatok kézfeltartással, majd jelöljétek meg a többség tippjét!</p>
        </RoundPanel>
      )}
    </div>
  );
}
