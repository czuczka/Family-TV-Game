import { OrderingBoard, OrderReveal, type OrderItem } from '../../components/OrderingBoard';
import { Explanation, RoundPanel, SourceList } from '../../components/RoundPanel';
import { getCorrectSortOrder, isExactSortOrder } from '../../engine/session';
import type { RoundViewProps } from '../types';
import { formatValue } from '../format';

export function SortRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  revealExtras,
}: RoundViewProps<'sort'>) {
  const byId = new Map(question.items.map((item) => [item.id, item]));
  const labels = new Map(question.items.map((item) => [item.id, item.labelHu]));
  const displayItems: OrderItem[] = round.choices
    .map((id) => byId.get(id))
    .filter((item) => item !== undefined)
    .map((item) => ({ id: item.id, label: item.labelHu }));

  if (!revealed) {
    return (
      <div className="game-board">
        <div className="sort-stage">
          <OrderingBoard
            items={displayItems}
            picked={round.selection}
            disabled={paused}
            onPick={(itemId) => dispatch({ type: 'SORT_PICK', itemId })}
          />
        </div>
        <RoundPanel revealed={false} label="Rakd sorrendbe!" title={question.promptHu}>
          <p>
            Beszéljétek meg, majd kattintsatok a kártyákra a választott sorrendben. Szóban is
            játszhattok: a megoldás bármikor felfedhető.
          </p>
        </RoundPanel>
      </div>
    );
  }

  const correct: OrderItem[] = getCorrectSortOrder(question).map((id) => {
    const item = byId.get(id)!;
    return {
      id,
      label: item.labelHu,
      detail: formatValue(item.value, question.unitHu, item.displayValueHu),
    };
  });
  const attempted = round.selection.length > 0;
  const exact = isExactSortOrder(question, round.selection);
  const anyMatch = round.selection.some((id, index) => id === correct[index]?.id);
  const title = !attempted
    ? 'Íme a sorrend!'
    : exact
      ? 'Pontos sorrend!'
      : anyMatch
        ? 'Majdnem!'
        : 'Nem egészen!';

  return (
    <div className="game-board">
      <div className="sort-stage">
        <OrderReveal correct={correct} attempt={round.selection} labels={labels} />
      </div>
      <RoundPanel revealed label="A helyes sorrend" title={title}>
        <p className="reveal-question">{question.promptHu}</p>
        <Explanation text={question.explanationHu} />
        <SourceList sources={question.sources} />
        {revealExtras}
      </RoundPanel>
    </div>
  );
}
