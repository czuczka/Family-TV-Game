import type { Difficulty, GameId, Question } from '../content/schemas';
import { createSeededRandom, hashString, seededShuffle, shuffleWith } from './rng';

export type DifficultyFilter = 'kids' | 'family' | 'adult';

/** `Családi` is the default mix; `Gyerek` and `Felnőtt` narrow it. `Felnőtt` means harder, never mature. */
export const DIFFICULTY_LEVELS: Readonly<Record<DifficultyFilter, readonly Difficulty[]>> = {
  kids: ['easy'],
  family: ['easy', 'medium', 'hard'],
  adult: ['medium', 'hard'],
};

/** `generations` keeps only questions tagged as Generációk content, across every selected game. */
export type ContentTheme = 'all' | 'generations';
export const GENERATIONS_TAG = 'generations';

export type ContentFilter = Readonly<{
  gameIds: readonly GameId[];
  difficulty: DifficultyFilter;
  theme?: ContentTheme;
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
  const themed = filter.theme === 'generations';
  const seen = new Set<string>();
  // De-duplicating by ID means a tagged question is never counted twice in one session.
  return questions.filter((question) => {
    if (seen.has(question.id)) return false;
    seen.add(question.id);
    return (
      games.has(question.gameId) &&
      levels.includes(question.difficulty) &&
      (!themed || question.tags.includes(GENERATIONS_TAG))
    );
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
    gameOrder.map((gameId) => {
      const shuffled = seededShuffle(
        eligible.filter((question) => question.gameId === gameId),
        (request.seed ^ hashString(gameId)) >>> 0,
      );
      const ordered = gameId === 'generations' ? alternateEras(shuffled) : shuffled;
      return [gameId, ordered.map((question) => question.id)];
    }),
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

type Era = 'retro' | 'modern' | 'shared';
const eraOf = (question: Question): Era | null =>
  question.gameId === 'generations' ? question.era : null;

/**
 * Generációk csatája order: retro and modern alternate while both have content, and a shared-era
 * clue follows each retro–modern pair. Input order (already shuffled) is kept within each era.
 */
export function alternateEras<Q extends Question>(questions: readonly Q[]): Q[] {
  const pools: Record<Era, Q[]> = { retro: [], modern: [], shared: [] };
  for (const question of questions) pools[eraOf(question) ?? 'shared'].push(question);

  const ordered: Q[] = [];
  let last: 'retro' | 'modern' | null = null;
  let sinceShared = 0;
  while (ordered.length < questions.length) {
    let era: Era;
    if (sinceShared >= 2 && pools.shared.length > 0) {
      era = 'shared';
    } else {
      const want: 'retro' | 'modern' =
        last === 'retro'
          ? 'modern'
          : last === 'modern'
            ? 'retro'
            : pools.retro.length >= pools.modern.length
              ? 'retro'
              : 'modern';
      const other: Era = want === 'retro' ? 'modern' : 'retro';
      era = pools[want].length > 0 ? want : pools.shared.length > 0 ? 'shared' : other;
    }
    ordered.push(pools[era].shift()!);
    if (era === 'shared') {
      sinceShared = 0;
    } else {
      last = era;
      sinceShared += 1;
    }
  }
  return ordered;
}

/** The era that should follow the last Generációk round played: the opposite one. */
function preferredEra(questions: readonly Question[], used: readonly string[]): Era | null {
  const byId = new Map(questions.map((question) => [question.id, question]));
  for (let index = used.length - 1; index >= 0; index -= 1) {
    const question = byId.get(used[index]);
    const era = question ? eraOf(question) : null;
    if (!era) continue;
    if (era === 'shared') return null;
    return era === 'retro' ? 'modern' : 'retro';
  }
  return null;
}

export type FreePlayAvailability = Readonly<{ total: number; remaining: number }>;

/** Per-game question counts for the free-play picker; `used` is the session's schedule so far. */
export function getFreePlayAvailability(
  questions: readonly Question[],
  filter: ContentFilter,
  gameId: GameId,
  used: readonly string[],
): FreePlayAvailability {
  const ids = getEligibleQuestions(questions, { ...filter, gameIds: [gameId] }).map((q) => q.id);
  const usedIds = new Set(used);
  return { total: ids.length, remaining: ids.filter((id) => !usedIds.has(id)).length };
}

/**
 * The next free-play question of one game: a seeded draw from the questions not played yet. With
 * `replay` (an explicit host choice once a game runs dry) played questions may return, but never
 * the one that was just played when another exists.
 */
export function pickFreePlayQuestion(
  questions: readonly Question[],
  request: ContentFilter & Readonly<{ seed: number }>,
  gameId: GameId,
  used: readonly string[],
  replay = false,
): Question | null {
  const eligible = getEligibleQuestions(questions, { ...request, gameIds: [gameId] });
  const usedIds = new Set(used);
  let candidates = eligible.filter((question) => !usedIds.has(question.id));
  if (candidates.length === 0 && replay) {
    const last = used.at(-1);
    candidates = eligible.length > 1 ? eligible.filter((q) => q.id !== last) : eligible;
  }
  if (candidates.length === 0) return null;
  if (gameId === 'generations') {
    const era = preferredEra(eligible, used);
    const matching = candidates.filter((question) => eraOf(question) === era);
    if (matching.length > 0) candidates = matching;
  }
  const seed = (request.seed ^ hashString(gameId) ^ Math.imul(used.length + 1, 0x9e3779b1)) >>> 0;
  return seededShuffle(candidates, seed)[0];
}
