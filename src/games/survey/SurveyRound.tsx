import { useState, type CSSProperties, type FormEvent } from 'react';
import { RoundPanel, SourceList } from '../../components/RoundPanel';
import type { QuestionOf } from '../../content/schemas';
import { getSurveyBoard, isSurveyGuessingOver } from '../../engine/session';
import type { RoundViewProps } from '../types';
import { matchSurveyGuess } from './surveyMatcher';

function DataNote({ question }: Readonly<{ question: QuestionOf<'survey'> }>) {
  if (question.dataKind === 'curated') {
    return (
      <p className="survey-data-note">
        Játékhoz összeállított válaszok · a számok játékpontok, nem százalékok
      </p>
    );
  }
  const details = [
    question.surveyDenominator ? `${question.surveyDenominator} válaszadó` : null,
    question.surveyDate ?? null,
  ].filter(Boolean);
  return (
    <p className="survey-data-note">
      Felmérés: {question.surveyProvenanceHu}
      {details.length > 0 ? ` (${details.join(', ')})` : ''}
    </p>
  );
}

function Strikes({ strikes, max }: Readonly<{ strikes: number; max: number }>) {
  return (
    <p className="survey-strikes" aria-label={`Hibák: ${strikes} / ${max}`}>
      {Array.from({ length: max }, (_, index) => (
        <span key={index} className={index < strikes ? 'is-used' : ''} aria-hidden="true">
          ✗
        </span>
      ))}
    </p>
  );
}

export function SurveyRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  participants,
  scoringEnabled,
  revealExtras,
}: RoundViewProps<'survey'>) {
  const [draft, setDraft] = useState('');
  const survey = round.survey;
  const board = getSurveyBoard(question);
  const found = new Set(survey?.revealed ?? []);
  const subtotal = board.filter((answer) => found.has(answer.id)).reduce((t, a) => t + a.points, 0);
  const over = isSurveyGuessingOver(round);
  const lastGuess = survey?.lastGuess ?? null;
  const lastAnswer = board.find((answer) => answer.id === lastGuess?.answerId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const guess = draft.trim();
    if (!guess) return;
    dispatch({ type: 'SURVEY_GUESS', guess, answerId: matchSurveyGuess(question, guess) });
    setDraft('');
  };

  return (
    <div className="game-board">
      <div className="survey-stage">
        <ol className="survey-board" aria-label="Válaszfal">
          {board.map((answer, index) => {
            const isFound = found.has(answer.id);
            const shown = isFound || revealed;
            return (
              <li
                key={answer.id}
                className={`survey-slot ${isFound ? 'is-found' : ''} ${shown && !isFound ? 'is-missed' : ''}`}
              >
                <span className="survey-slot-number">{index + 1}</span>
                {shown ? (
                  <>
                    <strong>{answer.labelHu}</strong>
                    {!isFound ? <small>nem hangzott el</small> : null}
                    <span className="survey-points">{answer.points}</span>
                  </>
                ) : (
                  <span className="survey-cover" aria-label="Rejtett válasz" />
                )}
              </li>
            );
          })}
        </ol>
        <DataNote question={question} />
      </div>

      {revealed ? (
        <RoundPanel revealed label="A válaszfal" title={question.promptHu}>
          <p className="group-answer">
            Megtalált válaszok: <strong>{found.size}</strong> / {board.length} ·{' '}
            <strong>{subtotal}</strong> játékpont
          </p>
          <SourceList sources={question.sources} />
          {revealExtras}
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Mit mondana a többség?" title={question.promptHu}>
          {scoringEnabled && participants.length > 0 ? (
            <div className="active-picker" role="group" aria-label="Ki tippel most?">
              <span>Most tippel:</span>
              {participants.map((participant) => (
                <button
                  key={participant.id}
                  type="button"
                  className="chip-toggle"
                  style={{ '--team-color': participant.color } as CSSProperties}
                  aria-pressed={survey?.activeParticipantId === participant.id}
                  disabled={paused}
                  onClick={() =>
                    dispatch({ type: 'SET_ACTIVE_PARTICIPANT', participantId: participant.id })
                  }
                >
                  {participant.name}
                </button>
              ))}
            </div>
          ) : null}
          <form className="guess-form survey-guess" onSubmit={submit}>
            <label htmlFor="survey-guess-input">Elhangzott tipp</label>
            <div className="guess-row">
              <input
                id="survey-guess-input"
                value={draft}
                maxLength={80}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={paused || over}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button type="submit" disabled={paused || over || !draft.trim()}>
                Ellenőrzés
              </button>
            </div>
          </form>
          <div className="survey-feedback" role="status">
            {lastGuess?.outcome === 'matched' && lastAnswer ? (
              <p className="is-match">
                ✓ Talált: <strong>{lastAnswer.labelHu}</strong> ({lastAnswer.points} pont)
              </p>
            ) : null}
            {lastGuess?.outcome === 'duplicate' ? (
              <p>↺ Ez már fent van a táblán. Nem számít újra.</p>
            ) : null}
            {lastGuess?.outcome === 'unmatched' ? (
              <>
                <p>„{lastGuess.text}” nincs a táblán. Hibának számít, vagy írjátok másképp?</p>
                <div className="survey-feedback-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={paused}
                    onClick={() => dispatch({ type: 'SURVEY_DISMISS' })}
                  >
                    Másképp írom
                  </button>
                  <button
                    className="danger-button"
                    type="button"
                    disabled={paused}
                    onClick={() => dispatch({ type: 'SURVEY_STRIKE' })}
                  >
                    ✗ Hiba
                  </button>
                </div>
              </>
            ) : null}
            {over ? (
              <p className="is-over">
                {found.size === board.length
                  ? 'Minden válasz megvan!'
                  : 'Elfogyott a tippelés. Jöhet a teljes tábla!'}
              </p>
            ) : null}
          </div>
          {survey ? <Strikes strikes={survey.strikes} max={survey.maxStrikes} /> : null}
        </RoundPanel>
      )}
    </div>
  );
}
