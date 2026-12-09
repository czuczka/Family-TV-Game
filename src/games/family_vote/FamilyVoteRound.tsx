import { useEffect, useState, type FormEvent } from 'react';
import { AssetImage } from '../../components/AssetImage';
import { RoundPanel } from '../../components/RoundPanel';
import type { VoteResult } from '../../engine/session';
import type { RoundViewProps } from '../types';

const COUNTDOWN_SECONDS = 3;

/** 3–2–1 from the stored start time, then the call to point; purely visual, never a deadline. */
function useCountdownLabel(countdownAt: number | null): string | null {
  const [now, setNow] = useState(() => Date.now());
  const running = countdownAt !== null && now - countdownAt < COUNTDOWN_SECONDS * 1000;

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(interval);
  }, [countdownAt, running]);

  if (countdownAt === null) return null;
  const left = COUNTDOWN_SECONDS - Math.floor(Math.max(0, now - countdownAt) / 1000);
  return left > 0 ? String(left) : 'Mutassatok!';
}

function describe(result: VoteResult): string {
  return result.kind === 'tie'
    ? 'Döntetlen – többen is nyertek'
    : `A többség szerint: ${result.name}`;
}

export function FamilyVoteRound({
  question,
  round,
  revealed,
  paused,
  dispatch,
  getAsset,
  participants,
}: RoundViewProps<'family_vote'>) {
  const [name, setName] = useState('');
  const countdownAt = round.vote?.countdownAt ?? null;
  const label = useCountdownLabel(countdownAt);
  const result = round.vote?.result ?? null;
  const illustration = question.illustrationAssetId
    ? getAsset(question.illustrationAssetId)
    : undefined;

  const record = (next: VoteResult | null) => dispatch({ type: 'VOTE_RECORD', result: next });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    record({ kind: 'named', name });
    setName('');
  };

  return (
    <div className="game-board">
      <div className="vote-stage">
        <blockquote className="vote-card">
          {illustration ? <AssetImage asset={illustration} /> : null}
          <p>{question.scenarioHu}</p>
        </blockquote>
        {!revealed && label ? (
          <p className={`vote-countdown ${label.length > 1 ? 'is-go' : ''}`} role="status">
            {label}
          </p>
        ) : null}
        {!revealed && !label ? (
          <p className="vote-instruction">
            <span aria-hidden="true">👉</span> A „3, 2, 1!” után mindenki egyszerre mutasson!
          </p>
        ) : null}
      </div>

      {revealed ? (
        <RoundPanel revealed label="Kire illik leginkább?" title="Nincs rossz válasz!">
          <p>Ez a kör csak a mókáról szól, pontot nem ér.</p>
          {question.followUpHu ? <p className="reveal-explanation">{question.followUpHu}</p> : null}
          <div className="vote-record">
            <p>
              {result ? (
                <strong>{describe(result)}</strong>
              ) : (
                'Ha szeretnétek, felírhatjátok, kire mutatott a legtöbb ujj (nem kötelező).'
              )}
            </p>
            {participants.length > 0 ? (
              <div className="vote-chips" role="group" aria-label="Gyors választás">
                {participants.map((participant) => (
                  <button
                    key={participant.id}
                    type="button"
                    className="chip-toggle"
                    disabled={paused}
                    onClick={() => record({ kind: 'named', name: participant.name })}
                  >
                    {participant.name}
                  </button>
                ))}
              </div>
            ) : null}
            <form className="guess-form vote-name" onSubmit={submit}>
              <label htmlFor="vote-name-input">Kire mutattak a legtöbben?</label>
              <div className="guess-row">
                <input
                  id="vote-name-input"
                  value={name}
                  maxLength={40}
                  autoComplete="off"
                  disabled={paused}
                  onChange={(event) => setName(event.target.value)}
                />
                <button type="submit" disabled={paused || !name.trim()}>
                  Felírás
                </button>
              </div>
            </form>
            <div className="vote-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={paused}
                onClick={() => record({ kind: 'tie' })}
              >
                Döntetlen
              </button>
              {result ? (
                <button
                  className="text-button"
                  type="button"
                  disabled={paused}
                  onClick={() => record(null)}
                >
                  Törlés
                </button>
              ) : null}
            </div>
          </div>
        </RoundPanel>
      ) : (
        <RoundPanel revealed={false} label="Kire illik leginkább?" title="Mutassatok rá!">
          <p>
            Olvassátok fel a helyzetet, számoljatok vissza, és mindenki egyszerre mutasson arra a
            családtagra, akire szerinte a legjobban illik.
          </p>
          <p>Nincs jó vagy rossz válasz, és pontot sem ér.</p>
        </RoundPanel>
      )}
    </div>
  );
}
