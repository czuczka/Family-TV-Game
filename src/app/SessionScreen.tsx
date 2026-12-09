import { useEffect, useState, type ReactNode } from 'react';
import { ScoreStrip } from '../components/ScoreStrip';
import { catalog as defaultCatalog, type ContentCatalog } from '../content/catalog';
import { collectAssetIds } from '../content/assetRefs';
import type { Question } from '../content/schemas';
import {
  canScoreRound,
  getCurrentRound,
  getRoundId,
  getScore,
  getSurveyBoard,
  type RoundProgress,
  type SessionAction,
  type SessionState,
} from '../engine/session';
import { AuctionRound } from '../games/auction/AuctionRound';
import { CompareRound } from '../games/compare/CompareRound';
import { FamilyVoteRound } from '../games/family_vote/FamilyVoteRound';
import { GenerationsRound } from '../games/generations/GenerationsRound';
import { getChallengeControls } from '../games/controls';
import { articleFor } from '../games/format';
import { MemoryRound } from '../games/memory/MemoryRound';
import { ObjectRound } from '../games/object/ObjectRound';
import { PixelRound } from '../games/pixel/PixelRound';
import { RebusRound } from '../games/rebus/RebusRound';
import { getGameDefinition, gameRegistry } from '../games/registry';
import { SortRound } from '../games/sort/SortRound';
import { SurveyRound } from '../games/survey/SurveyRound';
import { TruthRound } from '../games/truth/TruthRound';
import { preloadImages } from '../services/preload';
import { FreePlayPicker } from './FreePlayPicker';

type SessionScreenProps = Readonly<{
  state: SessionState;
  dispatch: (action: SessionAction) => void;
  onExit: () => void;
  onPlayAgain: () => void;
  content?: ContentCatalog;
}>;

export function SessionScreen({
  state,
  dispatch,
  onExit,
  onPlayAgain,
  content = defaultCatalog,
}: SessionScreenProps) {
  const [exitOpen, setExitOpen] = useState(false);
  const betweenRounds = state.phase === 'summary' || state.phase === 'pick';
  const round = betweenRounds ? null : getCurrentRound(state);
  const question = round ? content.findQuestion(round.questionId) : undefined;
  const freePlay = state.settings.playMode === 'free';

  useEffect(() => {
    // Warm the cache for this round and the next one, so images are ready when they are shown.
    const paths = [state.currentRoundIndex, state.currentRoundIndex + 1].flatMap((index) => {
      const upcoming = state.schedule[index] ? content.findQuestion(state.schedule[index]) : null;
      return upcoming
        ? collectAssetIds(upcoming).map((id) => content.getAsset(id)?.path ?? '')
        : [];
    });
    preloadImages(paths);
  }, [content, state.currentRoundIndex, state.schedule]);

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

      if (event.code !== 'Space' || betweenRounds || !round || !question) return;
      event.preventDefault();

      if (state.paused) {
        dispatch({ type: 'RESUME' });
      } else if (state.phase === 'intro') {
        dispatch({ type: 'START_ROUND' });
      } else if (state.phase === 'challenge') {
        const { spaceAction } = getChallengeControls(question, round);
        if (spaceAction) dispatch(spaceAction);
      } else if (state.phase === 'reveal') {
        dispatch(canScoreRound(state) ? { type: 'OPEN_SCORING' } : { type: 'NEXT_ROUND' });
      } else if (state.phase === 'scoring') {
        dispatch({ type: 'NEXT_ROUND' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [betweenRounds, dispatch, exitOpen, question, round, state]);

  if (state.phase === 'pick') {
    return <FreePlayPicker state={state} questions={content.questions} dispatch={dispatch} />;
  }
  if (state.phase === 'summary' || !round) {
    return <SummaryScreen state={state} onExit={onExit} onPlayAgain={onPlayAgain} />;
  }

  const game = getGameDefinition(round.gameId);
  const total = state.schedule.length;
  const revealed = state.phase === 'reveal' || state.phase === 'scoring';

  return (
    <section
      className="tv-stage game-screen"
      aria-label={`${game.labelHu} játékképernyő`}
      data-game-id={round.gameId}
      data-phase={state.phase}
    >
      <header className="game-header">
        <button className="icon-button" type="button" onClick={() => setExitOpen(true)}>
          Kilépés
        </button>
        {freePlay ? (
          <div className="round-progress">
            <span>{state.currentRoundIndex + 1}. kör · Szabad játék</span>
          </div>
        ) : (
          <div
            className="round-progress"
            aria-label={`${state.currentRoundIndex + 1}. kör ${articleFor(total)} ${total}-ből`}
          >
            <span>
              {state.currentRoundIndex + 1} / {total}. kör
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
                  key={`${index}-${questionId}`}
                />
              ))}
            </div>
          </div>
        )}
        <span className="game-chip">
          <span aria-hidden="true">{game.icon}</span> {game.labelHu}
        </span>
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
            {game.icon}
          </span>
          <p className="eyebrow">Következik</p>
          <h1 className="screen-title">{game.labelHu}</h1>
          <p>{game.instructionHu}</p>
          {question?.gameId === 'memory' ? (
            <p className="intro-note">
              A kép csak {question.observeSeconds} másodpercig látható, utána jön a kérdés.
            </p>
          ) : null}
          <button
            className="primary-button"
            type="button"
            onClick={() => dispatch({ type: 'START_ROUND' })}
          >
            Kezdődhet
          </button>
          <small>Szóköz: kezdés</small>
        </div>
      ) : question ? (
        <GameRound
          question={question}
          round={round}
          revealed={revealed}
          paused={state.paused}
          dispatch={dispatch}
          content={content}
          participants={state.settings.participants}
          scoringEnabled={state.settings.scoringEnabled}
          revealExtras={
            state.phase === 'scoring' ? (
              <ScoringPanel state={state} question={question} dispatch={dispatch} />
            ) : null
          }
        />
      ) : (
        <MissingQuestion />
      )}

      <HostControls
        state={state}
        question={question}
        round={round}
        dispatch={dispatch}
        intro={state.phase === 'intro'}
      />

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
            <p>A kép és a visszaszámlálás is takarásban vár, amíg folytatjátok.</p>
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

function GameRound({
  question,
  content,
  ...common
}: Readonly<{
  question: Question;
  round: RoundProgress;
  revealed: boolean;
  paused: boolean;
  dispatch: (action: SessionAction) => void;
  content: ContentCatalog;
  participants: SessionState['settings']['participants'];
  scoringEnabled: boolean;
  revealExtras: ReactNode;
}>) {
  const shared = { ...common, getAsset: content.getAsset };
  switch (question.gameId) {
    case 'memory':
      return <MemoryRound question={question} {...shared} />;
    case 'sort':
      return <SortRound question={question} {...shared} />;
    case 'compare':
      return <CompareRound question={question} {...shared} />;
    case 'truth':
      return <TruthRound question={question} {...shared} />;
    case 'rebus':
      return <RebusRound question={question} {...shared} />;
    case 'object':
      return <ObjectRound question={question} {...shared} />;
    case 'pixel':
      return <PixelRound question={question} {...shared} />;
    case 'survey':
      return <SurveyRound question={question} {...shared} />;
    case 'auction':
      return <AuctionRound question={question} {...shared} />;
    case 'family_vote':
      return <FamilyVoteRound question={question} {...shared} />;
    case 'generations':
      return <GenerationsRound question={question} {...shared} />;
  }
}

function MissingQuestion() {
  return (
    <div className="round-intro">
      <p>Ez a feladvány most nem érhető el. Ugorjátok át ezt a kört.</p>
    </div>
  );
}

const PARTIAL_POINTS = [25, 50, 100] as const;

type Suggestion = Readonly<{ recipientId: string | null; points: number; label: string }>;

/** Game-specific award hints; the host still decides and applies every award by hand. */
function getSuggestion(state: SessionState, question: Question | undefined): Suggestion | null {
  const round = getCurrentRound(state);
  if (question?.gameId === 'survey' && round.survey) {
    const found = new Set(round.survey.revealed);
    const points = getSurveyBoard(question)
      .filter((answer) => found.has(answer.id))
      .reduce((total, answer) => total + answer.points, 0);
    if (points === 0) return null;
    return { recipientId: round.survey.activeParticipantId, points, label: 'táblapont' };
  }
  if (question?.gameId === 'auction' && round.auction?.outcome === 'success') {
    return { recipientId: round.auction.winnerId, points: 100, label: 'sikeres vállalás' };
  }
  return null;
}

function ScoringPanel({
  state,
  question,
  dispatch,
}: Readonly<{
  state: SessionState;
  question: Question | undefined;
  dispatch: (action: SessionAction) => void;
}>) {
  const roundId = getRoundId(state);
  const suggestion = getSuggestion(state, question);
  const lastAward = state.awards.at(-1);
  const failedAuction = getCurrentRound(state).auction?.outcome === 'fail';

  return (
    <div className="scoring-panel" aria-label="Pontok kiosztása">
      {failedAuction ? (
        <p className="scoring-note">A vállalás nem teljesült, ezért alapból nem jár pont.</p>
      ) : null}
      {state.settings.participants.map((participant) => {
        const award = state.awards.find(
          (entry) => entry.roundId === roundId && entry.recipientId === participant.id,
        );
        const give = (points: number) =>
          dispatch({ type: 'AWARD_POINTS', recipientId: participant.id, points });
        const suggested =
          suggestion &&
          (suggestion.recipientId === null || suggestion.recipientId === participant.id);
        return (
          <div
            className={`award-row ${suggested ? 'is-suggested' : ''}`}
            key={participant.id}
            role="group"
            aria-label={participant.name}
          >
            <strong>{participant.name}</strong>
            {award ? (
              <span className="award-done">✓ +{award.points} pont</span>
            ) : (
              <>
                {suggested ? (
                  <button
                    type="button"
                    className="award-suggested"
                    onClick={() => give(suggestion.points)}
                  >
                    +{suggestion.points} <small>{suggestion.label}</small>
                  </button>
                ) : null}
                {PARTIAL_POINTS.map((points) => (
                  <button key={points} type="button" onClick={() => give(points)}>
                    +{points}
                  </button>
                ))}
              </>
            )}
          </div>
        );
      })}
      <button
        className="undo-button"
        type="button"
        disabled={!lastAward || lastAward.roundId !== roundId}
        onClick={() => dispatch({ type: 'UNDO_LAST_AWARD' })}
      >
        Utolsó pont visszavonása
      </button>
    </div>
  );
}

function HostControls({
  state,
  question,
  round,
  dispatch,
  intro = false,
}: Readonly<{
  state: SessionState;
  question: Question | undefined;
  round: RoundProgress;
  dispatch: (action: SessionAction) => void;
  intro?: boolean;
}>) {
  const skip = (
    <button className="text-button" type="button" onClick={() => dispatch({ type: 'SKIP_ROUND' })}>
      Kör kihagyása
    </button>
  );

  if (intro) {
    return (
      <footer className="host-bar">
        {skip}
        <p>Esc: szünet</p>
      </footer>
    );
  }

  if (state.phase === 'challenge') {
    const controls = question
      ? getChallengeControls(question, round)
      : { buttons: [], hint: 'Szóköz: fő művelet · Esc: szünet' };
    return (
      <footer className="host-bar">
        {skip}
        <p>{controls.hint}</p>
        {controls.buttons.map((button) => (
          <button
            key={button.id}
            className={button.variant === 'primary' ? 'primary-button' : 'secondary-button'}
            type="button"
            disabled={button.disabled || state.paused}
            onClick={() => dispatch(button.action)}
          >
            {button.label}
          </button>
        ))}
      </footer>
    );
  }

  const freePlay = state.settings.playMode === 'free';
  const isLast = !freePlay && state.currentRoundIndex === state.schedule.length - 1;
  const nextLabel = freePlay ? 'Következő játék' : isLast ? 'Eredmények' : 'Következő kör';
  return (
    <footer className="host-bar">
      <span />
      <p>
        {state.phase === 'scoring'
          ? 'A pontozás kézi és opcionális.'
          : round.gameId === 'family_vote'
            ? 'Ez a kör nem változtat a pontokon.'
            : 'A megfejtés mindenki számára látható.'}
      </p>
      {canScoreRound(state) && state.phase === 'reveal' ? (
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
          {nextLabel}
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
  const played = state.rounds.filter((round) => round.completed && !round.skipped);
  const perGame = Object.values(gameRegistry)
    .map((game) => ({ game, count: played.filter((round) => round.gameId === game.id).length }))
    .filter(({ count }) => count > 0);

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
        <p>{played.length} kört játszottatok végig együtt.</p>
        {perGame.length > 0 ? (
          <ul className="summary-games" aria-label="Lejátszott játékok">
            {perGame.map(({ game, count }) => (
              <li key={game.id}>
                <span aria-hidden="true">{game.icon}</span> {game.labelHu} <strong>×{count}</strong>
              </li>
            ))}
          </ul>
        ) : null}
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
          <div className="cooperative-finish">
            {state.schedule.length} kör · Egy csapat · Sok közös tipp
          </div>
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
