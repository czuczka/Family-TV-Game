import type { CSSProperties } from 'react';
import { Explanation, RoundPanel, SourceList } from '../../components/RoundPanel';
import type { RoundViewProps } from '../types';
import { formatValue } from '../format';

export function CompareRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  revealExtras,
}: RoundViewProps<'compare'>) {
  const selected = round.selection[0] ?? null;
  const max = Math.max(question.left.value, question.right.value, 1);
  const answer =
    question.relation === 'equal'
      ? 'Ugyanannyi!'
      : question.relation === 'left'
        ? question.left.labelHu
        : question.right.labelHu;
  const select = (optionId: string) => dispatch({ type: 'SELECT_OPTION', optionId });

  const card = (sideId: 'left' | 'right') => {
    const item = question[sideId];
    const winner = question.relation === sideId || question.relation === 'equal';
    const isSelected = selected === sideId;
    return (
      <button
        type="button"
        className={`compare-card compare-card--${sideId} ${isSelected ? 'is-selected' : ''} ${
          revealed && winner ? 'is-winner' : ''
        }`}
        aria-pressed={isSelected}
        disabled={revealed || paused}
        onClick={() => select(sideId)}
      >
        <span className="choice-letter" aria-hidden="true">
          {sideId === 'left' ? 'A' : 'B'}
        </span>
        <strong className="compare-label">{item.labelHu}</strong>
        {revealed ? (
          <>
            <span className="compare-value">
              {formatValue(item.value, question.unitHu, item.displayValueHu)}
            </span>
            <span
              className="compare-bar"
              aria-hidden="true"
              style={{ '--bar-fraction': item.value / max } as CSSProperties}
            />
            {question.relation === sideId ? <span className="choice-badge">✓ Több</span> : null}
            {isSelected ? (
              <span className="choice-badge is-muted">
                {question.relation === sideId ? '' : '✗ '}A ti tippetek
              </span>
            ) : null}
          </>
        ) : null}
      </button>
    );
  };

  return (
    <div className="game-board">
      <div className="compare-stage">
        <div className="compare-pair">
          {card('left')}
          <span className="compare-versus" aria-hidden="true">
            vagy
          </span>
          {card('right')}
        </div>
        {question.allowEqual ? (
          <button
            type="button"
            className={`compare-equal ${selected === 'equal' ? 'is-selected' : ''} ${
              revealed && question.relation === 'equal' ? 'is-winner' : ''
            }`}
            aria-pressed={selected === 'equal'}
            disabled={revealed || paused}
            onClick={() => select('equal')}
          >
            <span aria-hidden="true">=</span> Ugyanannyi
            {revealed && question.relation === 'equal' ? (
              <span className="choice-badge">✓ Helyes</span>
            ) : null}
            {revealed && selected === 'equal' && question.relation !== 'equal' ? (
              <span className="choice-badge is-muted">✗ A ti tippetek</span>
            ) : null}
          </button>
        ) : null}
      </div>
      {revealed ? (
        <RoundPanel revealed label="A megfejtés" title={answer}>
          <p className="reveal-question">{question.promptHu}</p>
          <Explanation text={question.explanationHu} />
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Több vagy kevesebb?" title={question.promptHu}>
          <p>Mondjátok hangosan, vagy jelöljétek meg a közös tippet!</p>
        </RoundPanel>
      )}
    </div>
  );
}
