import { isAcceptedPixelGuess, normalizeGuess } from '../../src/games/pixel/guessMatcher';

describe('Pixeltipp guess matching', () => {
  it('ignores Hungarian accents, case, punctuation and spacing', () => {
    expect(normalizeGuess('  HŐLÉG-BALLON! ')).toBe('holegballon');
    expect(isAcceptedPixelGuess('hőlég ballon', ['Hőlégballon'])).toBe(true);
  });

  it('accepts declared aliases and small spelling mistakes', () => {
    expect(isAcceptedPixelGuess('bicigli', ['Kerékpár', 'bicikli', 'bringa'])).toBe(true);
    expect(isAcceptedPixelGuess('vilagitotoron', ['Világítótorony'])).toBe(true);
  });

  it('rejects unrelated answers and empty input', () => {
    expect(isAcceptedPixelGuess('körte', ['Kerékpár', 'bicikli'])).toBe(false);
    expect(isAcceptedPixelGuess('   ', ['Bagoly'])).toBe(false);
    // Very short answers need an exact match, so `sas` never opens `Sün`.
    expect(isAcceptedPixelGuess('sas', ['Sün', 'sündisznó'])).toBe(false);
    expect(isAcceptedPixelGuess('sun', ['Sün', 'sündisznó'])).toBe(true);
  });
});
