import type { CSSProperties } from 'react';
import { getScore, type SessionState } from '../engine/session';

export function ScoreStrip({ state }: Readonly<{ state: SessionState }>) {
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
