import type { CSSProperties } from 'react';
import type { GameId } from '../content/schemas';
import { getGameDefinition } from '../games/registry';

type GameWheelProps = Readonly<{
  /** Games enabled for this session; the reel only ever shows these. */
  gameIds: readonly GameId[];
  /** The game the schedule has already chosen. The reel always stops here. */
  targetGameId: GameId;
  /** Varies the reel order between rounds. */
  spinKey: number;
  animate: boolean;
}>;

const REEL_LOOPS = 2;

/**
 * Honest game-selection reel: purely decorative, it always lands on the round that the scheduler
 * already picked, and it never suggests that a different game could have come up.
 */
export function GameWheel({ gameIds, targetGameId, spinKey, animate }: GameWheelProps) {
  const target = getGameDefinition(targetGameId);
  const pool = gameIds.length > 1 ? gameIds : [];
  const offset = pool.length > 0 ? spinKey % pool.length : 0;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  const reel = animate
    ? [...Array.from({ length: REEL_LOOPS }, () => rotated).flat(), targetGameId]
    : [targetGameId];

  return (
    <span
      className={`game-wheel ${reel.length > 1 ? 'is-spinning' : ''}`}
      aria-hidden="true"
      data-testid="game-wheel"
      data-target={target.id}
      style={{ '--reel-steps': reel.length - 1 } as CSSProperties}
    >
      <span className="game-wheel-reel" key={spinKey}>
        {reel.map((gameId, index) => (
          <span key={`${index}-${gameId}`}>{getGameDefinition(gameId).icon}</span>
        ))}
      </span>
    </span>
  );
}
