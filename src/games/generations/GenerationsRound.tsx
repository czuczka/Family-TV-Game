import { AssetImage } from '../../components/AssetImage';
import { AcceptedAnswers, Explanation, RoundPanel, SourceList } from '../../components/RoundPanel';
import type { RoundViewProps } from '../types';

const ERA_BADGES = {
  retro: { icon: '🕰️', label: 'Retró', detail: 'A nagyszülők idejéből' },
  modern: { icon: '📱', label: 'Modern', detail: 'A mai gyerekek világából' },
  shared: { icon: '🤝', label: 'Közös', detail: 'Régen is, ma is ismerik' },
} as const;

const FORMAT_HINTS = {
  identify: 'Mi lehet ez? Akik ismerik, segítsenek a többieknek rájönni!',
  explain: 'Magyarázzátok el egymásnak! A fiatalabbak és az idősebbek is segíthetnek.',
} as const;

export function GenerationsRound({
  question,
  revealed,
  paused,
  dispatch,
  getAsset,
  revealExtras,
}: RoundViewProps<'generations'>) {
  const badge = ERA_BADGES[question.era];
  const clueAsset = question.clueAssetId ? getAsset(question.clueAssetId) : undefined;
  const revealAsset = question.revealAssetId ? getAsset(question.revealAssetId) : undefined;

  return (
    <div className="game-board">
      <div className="generations-stage">
        <p className={`era-badge is-${question.era}`}>
          <span aria-hidden="true">{badge.icon}</span> {badge.label}
          <small>{badge.detail}</small>
        </p>
        {revealed && revealAsset ? (
          <div className="object-frame">
            <AssetImage
              key="reveal"
              asset={revealAsset}
              alt={`A megfejtés: ${question.answerHu}`}
            />
          </div>
        ) : clueAsset ? (
          <div className="object-frame">
            <AssetImage
              key="clue"
              asset={clueAsset}
              onSkip={paused || revealed ? undefined : () => dispatch({ type: 'SKIP_ROUND' })}
            />
          </div>
        ) : null}
        {question.clueHu ? <p className="generations-clue">{question.clueHu}</p> : null}
      </div>

      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={question.answerHu}>
          <AcceptedAnswers aliases={question.aliasesHu} />
          <Explanation text={question.explanationHu} />
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Generációk csatája" title={question.promptHu}>
          <p>{FORMAT_HINTS[question.format]}</p>
        </RoundPanel>
      )}
    </div>
  );
}
