import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { trapFocus } from './focus';

type ConfirmDialogProps = Readonly<{
  title: string;
  detail: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}>;

/**
 * Used only for destructive choices (abandoning a game). The safe answer has focus, Esc cancels and
 * Tab stays inside the dialog, so a stray key press never throws a game away.
 */
export function ConfirmDialog({
  title,
  detail,
  confirmLabel,
  cancelLabel = 'Mégsem',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    cancelRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    } else if (event.key === 'Tab') {
      trapFocus(event, cardRef.current);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      <div className="modal-card" ref={cardRef}>
        <h2 id={titleId}>{title}</h2>
        <p>{detail}</p>
        <div className="modal-actions">
          <button ref={cancelRef} className="secondary-button" type="button" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button className="danger-button" type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
