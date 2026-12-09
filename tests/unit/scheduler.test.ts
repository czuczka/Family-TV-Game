import type { Question } from '../../src/content/schemas';
import {
  countAvailableRounds,
  createSchedule,
  getEligibleQuestions,
} from '../../src/engine/scheduler';
import { PLAYABLE_GAME_IDS } from '../../src/games/registry';
import { questions } from './helpers';

const gameOf = (id: string) => questions.find((question) => question.id === id)!.gameId;

describe('createSchedule', () => {
  it('is deterministic for a seed and never repeats a question', () => {
    const request = {
      gameIds: PLAYABLE_GAME_IDS,
      difficulty: 'family',
      roundCount: 20,
      seed: 2026,
    } as const;
    const first = createSchedule(questions, request);
    const second = createSchedule(questions, request);

    expect(first).toEqual(second);
    expect(first).toHaveLength(20);
    expect(new Set(first).size).toBe(20);
    expect(createSchedule(questions, { ...request, seed: 2027 })).not.toEqual(first);
  });

  it('plays every enabled game once per bag, so five rounds cover all five games', () => {
    for (let seed = 0; seed < 25; seed += 1) {
      const schedule = createSchedule(questions, {
        gameIds: PLAYABLE_GAME_IDS,
        difficulty: 'family',
        roundCount: 5,
        seed,
      });
      expect(new Set(schedule.map(gameOf))).toEqual(new Set(PLAYABLE_GAME_IDS));
    }
  });

  it('avoids adjacent duplicate games while another game has content', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const games = createSchedule(questions, {
        gameIds: PLAYABLE_GAME_IDS,
        difficulty: 'family',
        roundCount: 20,
        seed,
      }).map(gameOf);
      games.slice(1).forEach((gameId, index) => expect(gameId).not.toBe(games[index]));
    }
  });

  it('uses all content without adjacent repeats when the pool is exhausted', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const games = createSchedule(questions, {
        gameIds: PLAYABLE_GAME_IDS,
        difficulty: 'family',
        roundCount: 500,
        seed,
      }).map(gameOf);
      expect(games).toHaveLength(questions.length);
      games.slice(1).forEach((gameId, index) => expect(gameId).not.toBe(games[index]));
    }
  });

  it('applies difficulty filters', () => {
    const kids = createSchedule(questions, {
      gameIds: PLAYABLE_GAME_IDS,
      difficulty: 'kids',
      roundCount: 50,
      seed: 4,
    });
    const adult = createSchedule(questions, {
      gameIds: PLAYABLE_GAME_IDS,
      difficulty: 'adult',
      roundCount: 50,
      seed: 4,
    });
    const difficultyOf = (id: string) =>
      questions.find((question) => question.id === id)!.difficulty;

    expect(kids.length).toBeGreaterThan(0);
    expect(kids.every((id) => difficultyOf(id) === 'easy')).toBe(true);
    expect(adult.every((id) => difficultyOf(id) !== 'easy')).toBe(true);
  });

  it('returns a shorter schedule when content runs out, then adjacent repeats are unavoidable', () => {
    const pool = questions.filter((question) => question.gameId === 'pixel').slice(0, 2);
    const extra = questions.filter((question) => question.gameId === 'truth').slice(0, 1);
    const schedule = createSchedule([...pool, ...extra], {
      gameIds: ['pixel', 'truth'],
      difficulty: 'family',
      roundCount: 10,
      seed: 9,
    });

    expect(schedule).toHaveLength(3);
    expect(new Set(schedule).size).toBe(3);
    // With two pixel and one truth question, the only valid non-adjacent order is P T P.
    expect(schedule.map(gameOf)).toEqual(['pixel', 'truth', 'pixel']);
  });

  it('supports a single enabled game and an exhausted or empty selection', () => {
    const memory = createSchedule(questions, {
      gameIds: ['memory'],
      difficulty: 'family',
      roundCount: 20,
      seed: 1,
    });
    expect(memory.length).toBe(
      countAvailableRounds(questions, { gameIds: ['memory'], difficulty: 'family' }),
    );
    expect(
      createSchedule(questions, { gameIds: [], difficulty: 'family', roundCount: 5, seed: 1 }),
    ).toEqual([]);
    expect(
      createSchedule(questions, {
        gameIds: ['survey'],
        difficulty: 'family',
        roundCount: 5,
        seed: 1,
      }),
    ).toEqual([]);
  });

  it('counts a duplicated question ID only once', () => {
    const one = questions[0];
    const duplicated: Question[] = [one, { ...one }];
    expect(
      getEligibleQuestions(duplicated, { gameIds: [one.gameId], difficulty: 'family' }),
    ).toHaveLength(1);
  });
});
