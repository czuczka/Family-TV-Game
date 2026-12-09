import type { QuestionOf } from '../../content/schemas';
import { normalizeGuess } from '../pixel/guessMatcher';

/**
 * Exact matching only: a typed guess counts when, after case, diacritic and whitespace
 * normalization, it equals an answer label or one of its aliases. Unknown guesses are never
 * accepted silently, so the host decides about a strike instead.
 */
export function matchSurveyGuess(
  question: Pick<QuestionOf<'survey'>, 'answers'>,
  guess: string,
): string | null {
  const normalized = normalizeGuess(guess);
  if (!normalized) return null;
  const match = question.answers.find((answer) =>
    [answer.labelHu, ...answer.aliasesHu].some((text) => normalizeGuess(text) === normalized),
  );
  return match?.id ?? null;
}
