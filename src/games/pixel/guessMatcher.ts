export function normalizeGuess(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('hu-HU')
    .replace(/[^a-z0-9]/g, '');
}

function allowedDistance(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 9) return 2;
  return 3;
}

function levenshteinDistance(left: string, right: string): number {
  if (left === right) return 0;
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + substitutionCost,
      );
    }
    previous = current;
  }

  return previous[right.length];
}

export function isAcceptedPixelGuess(guess: string, acceptedAnswers: readonly string[]): boolean {
  const normalizedGuess = normalizeGuess(guess);
  if (!normalizedGuess) return false;

  return acceptedAnswers.some((answer) => {
    const normalizedAnswer = normalizeGuess(answer);
    const threshold = allowedDistance(Math.max(normalizedGuess.length, normalizedAnswer.length));
    return levenshteinDistance(normalizedGuess, normalizedAnswer) <= threshold;
  });
}
