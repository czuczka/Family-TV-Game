import { catalog, questionsOf } from '../../src/content/catalog';
import type { GameId, Question } from '../../src/content/schemas';
import { createSession, type SessionSettings } from '../../src/engine/session';

export const questions = catalog.questions;
export const pixelQuestions = questionsOf(questions, 'pixel');

export function makeSettings(overrides: Partial<SessionSettings> = {}): SessionSettings {
  return {
    mode: 'cooperative',
    scoringEnabled: false,
    participants: [],
    gameIds: ['pixel'],
    difficulty: 'family',
    theme: 'all',
    playMode: 'mixed',
    roundCount: 5,
    ...overrides,
  };
}

export const teamSettings = makeSettings({
  mode: 'teams',
  scoringEnabled: true,
  participants: [
    { id: 'team-one', name: '1. csapat', color: '#ffd447' },
    { id: 'team-two', name: '2. csapat', color: '#65e0c2' },
  ],
});

/** A one-round session for a specific question, for focused game tests. */
export function sessionFor(question: Question, seed = 7) {
  return createSession(
    makeSettings({ gameIds: [question.gameId], roundCount: 1 }),
    [question],
    seed,
    `test-${question.id}`,
  );
}

export function findQuestion<G extends GameId>(gameId: G, id: string) {
  const question = questionsOf(questions, gameId).find((candidate) => candidate.id === id);
  if (!question) throw new Error(`Missing test question ${id}`);
  return question;
}

/** The bundled catalog minus one game, for empty-pool scenarios. */
export function withoutGame(gameId: GameId) {
  return questions.filter((question) => question.gameId !== gameId);
}
