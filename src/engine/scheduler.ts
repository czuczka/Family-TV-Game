import type { Difficulty, GameId, Question } from '../content/schemas';
import { createSeededRandom, hashString, seededShuffle, shuffleWith } from './rng';

export type DifficultyFilter = 'kids' | 'family' | 'adult';

/** `Családi` is the default mix; `Gyerek` and `Felnőtt` narrow it. `Felnőtt` means harder, never mature. */
export const DIFFICULTY_LEVELS: Readonly<Record<DifficultyFilter, readonly Difficulty[]>> = {
  kids: ['easy'],
  family: ['easy', 'medium', 'hard'],
  adult: ['medium', 'hard'],
};

export type ContentFilter = Readonly<{
  gameIds: readonly GameId[];
  difficulty: DifficultyFilter;
}>;

export type ScheduleRequest = ContentFilter &
  Readonly<{
    roundCount: number;
    seed: number;
  }>;

export function getEligibleQuestions(
  questions: readonly Question[],
  filter: ContentFilter,
): Question[] {
  const levels = DIFFICULTY_LEVELS[filter.difficulty];
  const games = new Set(filter.gameIds);
  const seen = new Set<string>();
  return questions.filter((question) => {
    if (seen.has(question.id)) return false;
    seen.add(question.id);
    return games.has(question.gameId) && levels.includes(question.difficulty);
  });
}

/** How many distinct rounds the current filter can fill without repeating a question. */
export function countAvailableRounds(
  questions: readonly Question[],
  filter: ContentFilter,
): number {
  return getEligibleQuestions(questions, filter).length;
}

/**
 * Mixed-game schedule: games are drawn from a seeded shuffled bag, each game's questions from its
 * own seeded shuffled pool. Exhausted games drop out of the bag, adjacent duplicates are avoided
 * whenever another game still has content, and no question appears twice. The result can be shorter
 * than `roundCount` when content runs out; callers decide whether that is acceptable.
 */
export function createSchedule(questions: readonly Question[], request: ScheduleRequest): string[] {
  const eligible = getEligibleQuestions(questions, request);
  const gameOrder = [...new Set(request.gameIds)];
  const pools = new Map<GameId, string[]>(
    gameOrder.map((gameId) => [
      gameId,
      seededShuffle(
        eligible.filter((question) => question.gameId === gameId).map((question) => question.id),
        (request.seed ^ hashString(gameId)) >>> 0,
      ),
    ]),
  );
  const random = createSeededRandom(request.seed);
  const hasContent = (gameId: GameId) => (pools.get(gameId)?.length ?? 0) > 0;

  const schedule: string[] = [];
  let bag: GameId[] = [];
  let previous: GameId | null = null;

  while (schedule.length < request.roundCount) {
    const live = gameOrder.filter(hasContent);
    if (live.length === 0) break;

    bag = bag.filter(hasContent);
    if (bag.length === 0) bag = shuffleWith(live, random);

    let index = 0;
    const urgent = findUrgentGame(live, pools, previous, request.roundCount - schedule.length);
    if (urgent) {
      index = bag.indexOf(urgent);
      if (index === -1) {
        bag = [urgent, ...bag];
        index = 0;
      }
    } else if (bag[0] === previous && live.length > 1) {
      index = bag.findIndex((gameId) => gameId !== previous);
      if (index === -1) {
        bag = [
          ...bag,
          ...shuffleWith(
            live.filter((gameId) => gameId !== previous),
            random,
          ),
        ];
        index = bag.findIndex((gameId) => gameId !== previous);
      }
    }

    const [gameId] = bag.splice(index, 1);
    schedule.push(pools.get(gameId)!.shift()!);
    previous = gameId;
  }

  return schedule;
}

/**
 * When every remaining question will be used, a game holding more than half of them must be played
 * now (unless it was just played), otherwise an adjacent repeat becomes unavoidable later.
 */
function findUrgentGame(
  live: readonly GameId[],
  pools: ReadonlyMap<GameId, readonly string[]>,
  previous: GameId | null,
  slotsLeft: number,
): GameId | null {
  const total = live.reduce((sum, gameId) => sum + pools.get(gameId)!.length, 0);
  if (total > slotsLeft) return null;
  for (const gameId of live) {
    const count = pools.get(gameId)!.length;
    if (gameId !== previous && count > total - count) return gameId;
  }
  return null;
}
