export type Choice = Readonly<{ id: string; label: string; detail?: string }>;

type ChoiceCardsProps = Readonly<{
  choices: readonly Choice[];
  selectedId: string | null;
  /** Only passed after reveal; before that no card may hint at the answer. */
  correctId?: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
  label: string;
  className?: string;
}>;

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Large answer cards. Correctness is shown with icon + text, never by colour alone. */
export function ChoiceCards({
  choices,
  selectedId,
  correctId,
  disabled = false,
  onSelect,
  label,
  className = '',
}: ChoiceCardsProps) {
  const revealed = correctId !== undefined;
  return (
    <div className={`choice-cards ${className}`} role="group" aria-label={label}>
      {choices.map((choice, index) => {
        const selected = choice.id === selectedId;
        const correct = revealed && choice.id === correctId;
        const state = correct ? 'is-correct' : revealed && selected ? 'is-wrong' : '';
        return (
          <button
            key={choice.id}
            type="button"
            className={`choice-card ${selected ? 'is-selected' : ''} ${state}`}
            aria-pressed={selected}
            disabled={disabled || revealed}
            onClick={() => onSelect(choice.id)}
          >
            <span className="choice-letter" aria-hidden="true">
              {LETTERS[index] ?? index + 1}
            </span>
            <span className="choice-label">{choice.label}</span>
            {choice.detail ? <span className="choice-detail">{choice.detail}</span> : null}
            {correct ? <span className="choice-badge">✓ Helyes</span> : null}
            {revealed && selected && !correct ? (
              <span className="choice-badge is-muted">✗ A ti tippetek</span>
            ) : null}
            {revealed && selected && correct ? (
              <span className="choice-badge is-muted">A ti tippetek</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
