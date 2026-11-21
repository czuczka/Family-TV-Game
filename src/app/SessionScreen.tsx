import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { getPixelAsset, pixelQuestions } from '../content/pixelContent';
import {
  DEFAULT_REVEAL_STAGES,
  getPixelQuestion,
  getScore,
  type SessionAction,
  type SessionState,
} from '../engine/session';
import { PixelCanvas } from '../games/pixel/PixelCanvas';
import { isAcceptedPixelGuess } from '../games/pixel/guessMatcher';

type SessionScreenProps = Readonly<{
  state: SessionState;
  dispatch: (action: SessionAction) => void;
  onExit: () => void;
  onPlayAgain: () => void;
}>;

export function SessionScreen({ state, dispatch, onExit, onPlayAgain }: SessionScreenProps) {
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        event.repeat
      ) {
        return;
      }

      if (exitOpen) {
        if (event.key === 'Escape') setExitOpen(false);
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        dispatch({ type: state.paused ? 'RESUME' : 'PAUSE' });
        return;
      }

      if (event.code !== 'Space' || state.phase === 'summary') return;
      event.preventDefault();

      if (state.paused) {
        dispatch({ type: 'RESUME' });
      } else if (state.phase === 'intro') {
        dispatch({ type: 'START_ROUND' });
      } else if (state.phase === 'challenge') {
        const question = getPixelQuestion(pixelQuestions, state.schedule[state.currentRoundIndex]);
        const stages = question.revealStages ?? DEFAULT_REVEAL_STAGES;
        const stageIndex = state.rounds[state.currentRoundIndex].stageIndex;
        dispatch(
          stageIndex < stages.length - 1
            ? { type: 'ADVANCE_STAGE', stageCount: stages.length }
            : { type: 'REVEAL' },
        );
      } else if (state.phase === 'reveal') {
        dispatch(state.settings.scoringEnabled ? { type: 'OPEN_SCORING' } : { type: 'NEXT_ROUND' });
      } else if (state.phase === 'scoring') {
        dispatch({ type: 'NEXT_ROUND' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, exitOpen, state]);

  if (state.phase === 'summary') {
    return <SummaryScreen state={state} onExit={onExit} onPlayAgain={onPlayAgain} />;
  }

  const question = getPixelQuestion(pixelQuestions, state.schedule[state.currentRoundIndex]);
  const asset = getPixelAsset(question.imageAssetId);
  const stages = question.revealStages ?? DEFAULT_REVEAL_STAGES;
  const round = state.rounds[state.currentRoundIndex];
  const revealed = state.phase === 'reveal' || state.phase === 'scoring';
  const suggestedPoints = [100, 80, 60, 40, 20, 10][round.stageIndex] ?? 10;

  return (
    <section className="tv-stage game-screen" aria-label="Pixeltipp játékképernyő">
      <header className="game-header">
        <button className="icon-button" type="button" onClick={() => setExitOpen(true)}>
          Kilépés
        </button>
        <div className="round-progress" aria-label={`${state.currentRoundIndex + 1}. kör az 5-ből`}>
          <span>
            {state.currentRoundIndex + 1} / {state.schedule.length}. kör
          </span>
          <div aria-hidden="true">
            {state.schedule.map((questionId, index) => (
              <i
                className={
                  index < state.currentRoundIndex
                    ? 'is-done'
                    : index === state.currentRoundIndex
                      ? 'is-current'
                      : ''
                }
                key={questionId}
              />
            ))}
          </div>
        </div>
        <ScoreStrip state={state} />
        <button
          className="icon-button"
          type="button"
          onClick={() => dispatch({ type: state.paused ? 'RESUME' : 'PAUSE' })}
        >
          {state.paused ? 'Folytatás' : 'Szünet'}
        </button>
      </header>

      {state.phase === 'intro' ? (
        <div className="round-intro">
          <span className="round-intro-icon" aria-hidden="true">
            ▦
          </span>
          <p className="eyebrow">Következik</p>
          <h1 className="screen-title">Pixeltipp</h1>
          <p>Találjátok ki együtt, mi rejtőzik a nagy pixelek mögött!</p>
          <button
            className="primary-button"
            type="button"
            onClick={() => dispatch({ type: 'START_ROUND' })}
          >
            Kezdődhet
          </button>
          <small>Szóköz: kezdés</small>
        </div>
      ) : (
        <div className="game-board">
          <PixelCanvas
            assetPath={asset.path}
            neutralAltHu={asset.altHu}
            answerHu={question.answerHu}
            stageWidth={stages[round.stageIndex]}
            revealed={revealed}
          />

          <aside className={`round-panel ${revealed ? 'is-revealed' : ''}`}>
            {revealed ? (
              <>
                <p className="panel-label">A megfejtés</p>
                <h1>{question.answerHu}</h1>
                <p className="category-chip">{question.categoryHu}</p>
                <p className="reveal-note">
                  {state.settings.scoringEnabled
                    ? `Javasolt érték ezen a szinten: ${suggestedPoints} pont`
                    : 'Szép találat! A következő kört ti indítjátok.'}
                </p>
                {round.guessAccepted && round.guess ? (
                  <p className="accepted-guess">
                    Elfogadott tipp: <strong>„{round.guess}”</strong>
                  </p>
                ) : null}
                {state.phase === 'scoring' ? (
                  <ScoringPanel state={state} dispatch={dispatch} />
                ) : null}
              </>
            ) : (
              <>
                <p className="panel-label">Pixeltipp</p>
                <h1>{question.promptHu}</h1>
                <p>
                  Beszéljétek meg hangosan, majd kérjetek élesebb képet vagy fedjétek fel a választ.
                </p>
                <GuessForm
                  answerHu={question.answerHu}
                  aliasesHu={question.aliasesHu}
                  round={round}
                  dispatch={dispatch}
                />
                <div className="stage-meter">
                  <span>Részletesség</span>
                  <strong>
                    {round.stageIndex + 1} / {stages.length}
                  </strong>
                  <div aria-hidden="true">
                    {stages.map((stage, index) => (
                      <i className={index <= round.stageIndex ? 'is-active' : ''} key={stage} />
                    ))}
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {state.phase !== 'intro' ? (
        <HostControls state={state} stageCount={stages.length} dispatch={dispatch} />
      ) : (
        <div />
      )}

      {state.paused ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
        >
          <div className="modal-card pause-card">
            <span aria-hidden="true">⏸</span>
            <h2 id="pause-title">A játék szünetel</h2>
            <p>A kép takarásban marad, amíg folytatjátok.</p>
            <button
              className="primary-button"
              type="button"
              onClick={() => dispatch({ type: 'RESUME' })}
            >
              Folytatás
            </button>
          </div>
        </div>
      ) : null}

      {exitOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-title"
        >
          <div className="modal-card">
            <h2 id="exit-title">Kiléptek a játékból?</h2>
            <p>Az eddigi körök és pontok törlődnek.</p>
            <div className="modal-actions">
              <button className="secondary-button" type="button" onClick={() => setExitOpen(false)}>
                Mégsem
              </button>
              <button className="danger-button" type="button" onClick={onExit}>
                Kilépés
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function GuessForm({
  answerHu,
  aliasesHu,
  round,
  dispatch,
}: Readonly<{
  answerHu: string;
  aliasesHu: readonly string[];
  round: SessionState['rounds'][number];
  dispatch: (action: SessionAction) => void;
}>) {
  const submitGuess = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem('pixel-guess');
    if (!(input instanceof HTMLInputElement)) return;
    const guess = input.value.trim();
    if (!guess) return;

    dispatch({
      type: 'SUBMIT_GUESS',
      guess,
      accepted: isAcceptedPixelGuess(guess, [answerHu, ...aliasesHu]),
    });
    input.select();
  };

  return (
    <form className="guess-form" onSubmit={submitGuess}>
      <label htmlFor="pixel-guess">Írjátok be a tippet, ha szeretnétek</label>
      <div className="guess-row">
        <input
          id="pixel-guess"
          name="pixel-guess"
          type="text"
          maxLength={80}
          autoComplete="off"
          placeholder="Például: bicikli"
          aria-describedby={round.guess && !round.guessAccepted ? 'guess-feedback' : undefined}
        />
        <button type="submit">Tipp</button>
      </div>
      {round.guess && !round.guessAccepted ? (
        <p className="guess-feedback" id="guess-feedback" role="status">
          Ez még nem talált. Próbáljátok újra, vagy kérjetek élesebb képet!
        </p>
      ) : null}
    </form>
  );
}

function ScoreStrip({ state }: Readonly<{ state: SessionState }>) {
  if (!state.settings.scoringEnabled) return <span className="header-chip">Közös játék</span>;
  return (
    <div className="score-strip" aria-label="Pontállás">
      {state.settings.participants.map((participant) => (
        <span key={participant.id} style={{ '--team-color': participant.color } as CSSProperties}>
          {participant.name} <strong>{getScore(state, participant.id)}</strong>
        </span>
      ))}
    </div>
  );
}

function ScoringPanel({
  state,
  dispatch,
}: Readonly<{ state: SessionState; dispatch: (action: SessionAction) => void }>) {
  const roundId = state.schedule[state.currentRoundIndex];
  return (
    <div className="scoring-panel" aria-label="Pontok kiosztása">
      {state.settings.participants.map((participant) => {
        const awarded = state.awards.some(
          (award) => award.roundId === roundId && award.recipientId === participant.id,
        );
        return (
          <div className="award-row" key={participant.id}>
            <strong>{participant.name}</strong>
            <button
              type="button"
              disabled={awarded}
              onClick={() =>
                dispatch({ type: 'AWARD_POINTS', recipientId: participant.id, points: 50 })
              }
            >
              +50
            </button>
            <button
              type="button"
              disabled={awarded}
              onClick={() =>
                dispatch({ type: 'AWARD_POINTS', recipientId: participant.id, points: 100 })
              }
            >
              +100
            </button>
          </div>
        );
      })}
      <button
        className="undo-button"
        type="button"
        disabled={state.awards.length === 0}
        onClick={() => dispatch({ type: 'UNDO_LAST_AWARD' })}
      >
        Utolsó pont visszavonása
      </button>
    </div>
  );
}

function HostControls({
  state,
  stageCount,
  dispatch,
}: Readonly<{
  state: SessionState;
  stageCount: number;
  dispatch: (action: SessionAction) => void;
}>) {
  const round = state.rounds[state.currentRoundIndex];
  if (state.phase === 'challenge') {
    return (
      <footer className="host-bar">
        <button
          className="text-button"
          type="button"
          onClick={() => dispatch({ type: 'SKIP_ROUND' })}
        >
          Kör kihagyása
        </button>
        <p>Szóköz: fő művelet · Esc: szünet</p>
        <button
          className="secondary-button"
          type="button"
          onClick={() => dispatch({ type: 'REVEAL' })}
        >
          Megoldás
        </button>
        <button
          className="primary-button"
          type="button"
          disabled={round.stageIndex >= stageCount - 1}
          onClick={() => dispatch({ type: 'ADVANCE_STAGE', stageCount })}
        >
          Élesebben
        </button>
      </footer>
    );
  }

  return (
    <footer className="host-bar">
      <span />
      <p>
        {state.phase === 'scoring'
          ? 'A pontozás kézi és opcionális.'
          : 'A megfejtés mindenki számára látható.'}
      </p>
      {state.settings.scoringEnabled && state.phase === 'reveal' ? (
        <>
          <button
            className="secondary-button"
            type="button"
            onClick={() => dispatch({ type: 'NEXT_ROUND' })}
          >
            Pont nélkül tovább
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => dispatch({ type: 'OPEN_SCORING' })}
          >
            Pontozás
          </button>
        </>
      ) : (
        <button
          className="primary-button"
          type="button"
          onClick={() => dispatch({ type: 'NEXT_ROUND' })}
        >
          {state.currentRoundIndex === state.schedule.length - 1 ? 'Eredmények' : 'Következő kör'}
        </button>
      )}
    </footer>
  );
}

function SummaryScreen({
  state,
  onExit,
  onPlayAgain,
}: Readonly<{ state: SessionState; onExit: () => void; onPlayAgain: () => void }>) {
  const completed = state.rounds.filter((round) => round.completed).length;
  return (
    <section className="tv-stage summary-screen" aria-labelledby="summary-title">
      <div className="summary-content">
        <span className="summary-icon" aria-hidden="true">
          ★
        </span>
        <p className="eyebrow">Vége a játéknak</p>
        <h1 id="summary-title" className="screen-title">
          Szép játék volt!
        </h1>
        <p>{completed} különböző képet fejtettetek meg együtt.</p>
        {state.settings.scoringEnabled ? (
          <div className="final-scores">
            {state.settings.participants.map((participant) => (
              <article key={participant.id}>
                <span>{participant.name}</span>
                <strong>{getScore(state, participant.id)}</strong>
                <small>pont</small>
              </article>
            ))}
          </div>
        ) : (
          <div className="cooperative-finish">Öt kör · Egy csapat · Sok közös tipp</div>
        )}
        <div className="summary-actions">
          <button className="secondary-button" type="button" onClick={onExit}>
            Főképernyő
          </button>
          <button className="primary-button" type="button" onClick={onPlayAgain}>
            Új játék
          </button>
        </div>
      </div>
    </section>
  );
}
