import { AssetImage } from '../../components/AssetImage';
import { ChoiceCards } from '../../components/ChoiceCards';
import {
  AcceptedAnswers,
  Explanation,
  HintCard,
  RoundPanel,
  SourceList,
} from '../../components/RoundPanel';
import type { RoundViewProps } from '../types';

const ERA_LABELS = {
  retro: 'A régi idők tárgya',
  modern: 'Mai tárgy',
  shared: 'Régen is, ma is használják',
} as const;

export function ObjectRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  getAsset,
  revealExtras,
}: RoundViewProps<'object'>) {
  const objectAsset = getAsset(question.objectAssetId);
  const usageAsset = question.usageAssetId ? getAsset(question.usageAssetId) : undefined;
  const options = question.options;
  const picked = options?.find((option) => option.id === round.selection[0]);

  return (
    <div className="game-board">
      <div className="object-stage">
        <div className={`object-frame ${options ? 'has-options' : ''}`}>
          {revealed ? (
            <AssetImage
              key="reveal"
              asset={usageAsset ?? objectAsset}
              alt={`A megfejtés: ${question.answerHu}`}
            />
          ) : (
            <AssetImage
              key="challenge"
              asset={objectAsset}
              onSkip={paused ? undefined : () => dispatch({ type: 'SKIP_ROUND' })}
            />
          )}
        </div>
        {options ? (
          <ChoiceCards
            className="object-choices"
            label="Válaszlehetőségek"
            choices={options.map((option) => ({ id: option.id, label: option.labelHu }))}
            selectedId={round.selection[0] ?? null}
            correctId={revealed ? question.correctOptionId : undefined}
            disabled={paused || revealed}
            onSelect={(optionId) => dispatch({ type: 'SELECT_OPTION', optionId })}
          />
        ) : null}
      </div>

      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={question.answerHu}>
          {question.era ? <p className="category-chip">{ERA_LABELS[question.era]}</p> : null}
          {picked ? (
            <p className="group-answer">
              {picked.id === question.correctOptionId ? '✓' : '✗'} A ti tippetek:{' '}
              <strong>{picked.labelHu}</strong>
            </p>
          ) : null}
          <AcceptedAnswers aliases={question.aliasesHu} />
          <Explanation text={question.explanationHu} />
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Mire való ez?" title={question.promptHu}>
          <p>Találgassatok hangosan: mire használhatják ezt a tárgyat?</p>
          <HintCard text={question.hintHu} shown={round.hintShown} />
        </RoundPanel>
      )}
    </div>
  );
}
