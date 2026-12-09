export type OrderItem = Readonly<{ id: string; label: string; detail?: string }>;

type OrderingBoardProps = Readonly<{
  items: readonly OrderItem[];
  picked: readonly string[];
  disabled?: boolean;
  onPick: (id: string) => void;
}>;

/** Click-to-order: cards stay in their shuffled place and receive their chosen position number. */
export function OrderingBoard({ items, picked, disabled = false, onPick }: OrderingBoardProps) {
  const labels = new Map(items.map((item) => [item.id, item.label]));
  return (
    <div className="ordering-board">
      <div className="order-pool" role="group" aria-label="Rendezendő elemek">
        {items.map((item) => {
          const position = picked.indexOf(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`order-card ${position >= 0 ? 'is-picked' : ''}`}
              disabled={disabled || position >= 0}
              onClick={() => onPick(item.id)}
              aria-label={position >= 0 ? `${item.label}, ${position + 1}. hely` : item.label}
            >
              <span className="order-position" aria-hidden="true">
                {position >= 0 ? `${position + 1}.` : '?'}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      <ol className="order-slots" aria-label="A ti sorrendetek">
        {items.map((item, index) => (
          <li key={item.id} className={picked[index] ? 'is-filled' : ''}>
            <span aria-hidden="true">{index + 1}.</span>
            {picked[index] ? labels.get(picked[index]) : <em>üres</em>}
          </li>
        ))}
      </ol>
    </div>
  );
}

type OrderRevealProps = Readonly<{
  correct: readonly OrderItem[];
  attempt: readonly string[];
  labels: ReadonlyMap<string, string>;
}>;

/** Correct order with values, next to the group's attempt marked per position. */
export function OrderReveal({ correct, attempt, labels }: OrderRevealProps) {
  const hasAttempt = attempt.length > 0;
  return (
    <div className="order-reveal">
      <ol className="order-solution" aria-label="A helyes sorrend">
        {correct.map((item, index) => {
          const guessed = attempt[index];
          const match = guessed === item.id;
          return (
            <li key={item.id} className="order-solution-row">
              <span className="order-position" aria-hidden="true">
                {index + 1}.
              </span>
              <strong>{item.label}</strong>
              {item.detail ? <span className="order-value">{item.detail}</span> : null}
              {hasAttempt ? (
                <span className={`order-attempt ${match ? 'is-match' : 'is-miss'}`}>
                  {match
                    ? '✓ Eltaláltátok'
                    : guessed
                      ? `✗ Ti: ${labels.get(guessed) ?? '?'}`
                      : '✗ Nem jelöltétek'}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
