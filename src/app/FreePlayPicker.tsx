import { ScoreStrip } from '../components/ScoreStrip';
import type { GameId, Question } from '../content/schemas';
import { getFreePlayAvailability, pickFreePlayQuestion } from '../engine/scheduler';
import type { SessionAction, SessionState } from '../engine/session';
import { getGameDefinition } from '../games/registry';

type FreePlayPickerProps = Readonly<{
  state: SessionState;
  questions: readonly Question[];
  dispatch: (action: SessionAction) => void;
}>;

/** Free play between rounds: the host picks the next game, or ends the evening. */
export function FreePlayPicker({ state, questions, dispatch }: FreePlayPickerProps) {
  const { settings } = state;
  const played = state.rounds.filter((round) => round.completed && !round.skipped).length;

  const play = (gameId: GameId, replay: boolean) => {
    const question = pickFreePlayQuestion(
      questions,
      { ...settings, seed: state.seed },
      gameId,
      state.schedule,
      replay,
    );
    if (question) dispatch({ type: 'PLAY_GAME', question, replay });
  };

  return (
    <section className="tv-stage free-play-screen" aria-labelledby="free-play-title">
      <header className="game-header">
        <span className="header-chip">Szabad játék</span>
        <p>{state.schedule.length === 0 ? 'Még nem volt kör' : `${played} lejátszott kör`}</p>
        <ScoreStrip state={state} />
      </header>

      <div className="free-play-content">
        <div className="setup-heading">
          <p className="eyebrow">Szabad játék</p>
          <h1 id="free-play-title" className="screen-title">
            Melyik játék jöjjön?
          </h1>
          <p>Válasszatok bármelyiket, akár ugyanazt többször is egymás után.</p>
        </div>

        <div className="game-tile-grid free-play-grid">
          {settings.gameIds.map((gameId) => {
            const game = getGameDefinition(gameId);
            const { total, remaining } = getFreePlayAvailability(
              questions,
              settings,
              gameId,
              state.schedule,
            );
            const replay = total > 0 && remaining === 0;
            let detail = `${remaining} új kérdés`;
            if (total === 0) detail = 'Nincs kérdés';
            else if (replay) detail = 'Elfogyott · Újrajátszás';
            return (
              <button
                key={gameId}
                type="button"
                className={`game-tile ${replay ? 'is-replay' : ''}`}
                disabled={total === 0}
                onClick={() => play(gameId, replay)}
              >
                <span className="game-tile-icon" aria-hidden="true">
                  {game.icon}
                </span>
                <strong>{game.labelHu}</strong>
                <small>{detail}</small>
              </button>
            );
          })}
        </div>

        <div className="setup-footer">
          <p className="setup-note">
            <span aria-hidden="true">💡</span>
            Az új kérdések nem ismétlődnek. Ha egy játék elfogyott, csak külön kérésre jön újra.
          </p>
          <button
            className="secondary-button"
            type="button"
            onClick={() => dispatch({ type: 'FINISH_SESSION' })}
          >
            Játék befejezése
          </button>
        </div>
      </div>
    </section>
  );
}
