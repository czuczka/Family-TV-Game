import type { Question } from '../content/schemas';
import { seededShuffle } from './rng';

export function createPixelSchedule(
  questions: readonly Question[],
  roundCount: number,
  seed: number,
): string[] {
  const eligible = questions.filter((question) => question.gameId === 'pixel');

  if (eligible.length < roundCount) {
    throw new Error(
      `Nincs elég Pixeltipp feladvány: ${roundCount} helyett csak ${eligible.length} érhető el.`,
    );
  }

  return seededShuffle(eligible, seed)
    .slice(0, roundCount)
    .map((question) => question.id);
}
