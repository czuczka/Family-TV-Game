import type { CSSProperties } from 'react';
import { getScore, type SessionState } from '../engine/session';

/** More than four entries switch to compact chips that wrap onto a second row. */
const CROWDED_AFTER = 4;

export function ScoreStrip({ state }: Readonly<{ state: SessionState }>) {
  if (!state.settings.scoringEnabled) return <span className="header-chip">Közös játék</span>;
  const { participants } = state.settings;
  return (
    <div
      className={`score-strip ${participants.length > CROWDED_AFTER ? 'is-crowded' : ''}`}
      aria-label="Pontállás"
    >
      {participants.map((participant) => (
        <span
          key={participant.id}
          title={participant.name}
          style={{ '--team-color': participant.color } as CSSProperties}
        >
          <span className="score-name">{participant.name}</span>{' '}
          <strong>{getScore(state, participant.id)}</strong>
        </span>
      ))}
    </div>
  );
}
