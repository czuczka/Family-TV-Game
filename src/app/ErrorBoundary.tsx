import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = Readonly<{ children: ReactNode; onReset: () => void }>;
type State = Readonly<{ failed: boolean }>;

/**
 * Last line of defence for restored or unexpected data: a render error shows a Hungarian recovery
 * card instead of a blank TV, and the reset discards the problematic session.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('A játék hibát észlelt, és visszaállt.', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="tv-stage summary-screen" aria-labelledby="error-title">
        <div className="summary-content">
          <span className="summary-icon" aria-hidden="true">
            !
          </span>
          <h1 id="error-title" className="screen-title">
            Hoppá, ez a játék elakadt
          </h1>
          <p>A mentett állást nem sikerült betölteni. Kezdjetek új játékot a főképernyőről.</p>
          <button
            className="primary-button"
            type="button"
            onClick={() => {
              this.setState({ failed: false });
              this.props.onReset();
            }}
          >
            Vissza a főképernyőre
          </button>
        </div>
      </section>
    );
  }
}
