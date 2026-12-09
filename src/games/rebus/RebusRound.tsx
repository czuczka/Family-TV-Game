import { AssetImage } from '../../components/AssetImage';
import {
  AcceptedAnswers,
  Explanation,
  HintCard,
  RoundPanel,
  SourceList,
} from '../../components/RoundPanel';
import type { AssetRef, QuestionOf } from '../../content/schemas';
import type { RoundViewProps } from '../types';
import { canRenderEmoji } from './emojiSupport';

type Clue = QuestionOf<'rebus'>['clues'][number];

function RebusClue({
  clue,
  getAsset,
}: Readonly<{ clue: Clue; getAsset: (id: string) => AssetRef | undefined }>) {
  if (clue.assetId) {
    return <AssetImage asset={getAsset(clue.assetId)} alt={clue.labelHu} className="rebus-image" />;
  }
  const symbol = clue.symbol ?? '';
  if (!canRenderEmoji(symbol)) {
    // Text fallback when the TV's emoji font lacks this glyph (e.g. older Windows builds).
    return <span className="rebus-word">{clue.labelHu}</span>;
  }
  return (
    <span className="rebus-symbol" role="img" aria-label={clue.labelHu}>
      {symbol}
    </span>
  );
}

export function RebusRound({
  question,
  round,
  revealed,
  getAsset,
  revealExtras,
}: RoundViewProps<'rebus'>) {
  const answerAsset = question.answerAssetId ? getAsset(question.answerAssetId) : undefined;

  return (
    <div className="game-board">
      <div className="rebus-stage">
        <ol className="rebus-clues" aria-label="Képes feladvány">
          {question.clues.map((clue, index) => (
            <li key={`${index}-${clue.symbol ?? clue.assetId}`}>
              <RebusClue clue={clue} getAsset={getAsset} />
            </li>
          ))}
        </ol>
        {revealed && answerAsset ? (
          <div className="rebus-answer-art">
            <AssetImage asset={answerAsset} alt={`A megfejtés: ${question.answerHu}`} />
          </div>
        ) : null}
      </div>

      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={question.answerHu}>
          {question.categoryHu ? <p className="category-chip">{question.categoryHu}</p> : null}
          <AcceptedAnswers aliases={question.aliasesHu} />
          <Explanation text={question.explanationHu} />
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Képbeszéd" title={question.promptHu}>
          <p>Mondjátok ki hangosan, mit jelentenek együtt a képek!</p>
          {question.categoryHu ? <p className="category-chip">{question.categoryHu}</p> : null}
          <HintCard text={question.hintHu} shown={round.hintShown} />
        </RoundPanel>
      )}
    </div>
  );
}
