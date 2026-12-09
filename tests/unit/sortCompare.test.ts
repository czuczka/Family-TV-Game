import { parseQuestionPack } from '../../src/content/packLoader';
import {
  getCorrectSortOrder,
  getSortDisplayOrder,
  isExactSortOrder,
} from '../../src/engine/session';
import { formatValue } from '../../src/games/format';
import { findQuestion, questions } from './helpers';

describe('sort evaluation', () => {
  const months = findQuestion('sort', 'sort-honapok');
  const heights = findQuestion('sort', 'sort-magassag');

  it('derives the correct order from values and direction using stable IDs', () => {
    expect(getCorrectSortOrder(months)).toEqual(['januar', 'aprilis', 'augusztus', 'december']);
    expect(getCorrectSortOrder(heights)).toEqual(['everest', 'mont-blanc', 'kekes', 'eiffel']);
  });

  it('accepts only the exact full order', () => {
    expect(isExactSortOrder(months, ['januar', 'aprilis', 'augusztus', 'december'])).toBe(true);
    expect(isExactSortOrder(months, ['januar', 'aprilis', 'december', 'augusztus'])).toBe(false);
    expect(isExactSortOrder(months, ['januar', 'aprilis', 'augusztus'])).toBe(false);
    expect(isExactSortOrder(months, [])).toBe(false);
  });

  it('shuffles the display order stably per seed and never shows the solved order', () => {
    for (const question of questions.filter((item) => item.gameId === 'sort')) {
      for (let seed = 0; seed < 30; seed += 1) {
        const order = getSortDisplayOrder(question, seed);
        expect(order).toEqual(getSortDisplayOrder(question, seed));
        expect(order).not.toEqual(getCorrectSortOrder(question));
        expect([...order].sort()).toEqual([...getCorrectSortOrder(question)].sort());
      }
    }
  });
});

describe('compare content rules', () => {
  const basePack = {
    schemaVersion: 1,
    id: 'compare-test',
    titleHu: 'Teszt',
    assets: [],
  };
  const question = {
    id: 'c1',
    gameId: 'compare',
    promptHu: 'Melyikből van több?',
    difficulty: 'easy',
    tags: [],
    left: { id: 'a', labelHu: 'A', value: 3 },
    right: { id: 'b', labelHu: 'B', value: 3 },
    relation: 'equal',
    unitHu: 'db',
  };

  it('requires a third choice when the values are equal', () => {
    expect(() => parseQuestionPack({ ...basePack, questions: [question] })).toThrow(/Ugyanannyi/);
    expect(() =>
      parseQuestionPack({ ...basePack, questions: [{ ...question, allowEqual: true }] }),
    ).not.toThrow();
  });

  it('rejects a relation that contradicts the values', () => {
    expect(() =>
      parseQuestionPack({
        ...basePack,
        questions: [{ ...question, allowEqual: true, relation: 'left' }],
      }),
    ).toThrow(/reláció/);
  });

  it('bundled compare questions derive their relation from values and allow equality', () => {
    const compare = questions.filter((item) => item.gameId === 'compare');
    expect(compare.some((item) => item.relation === 'equal')).toBe(true);
    // Equality must not be telegraphed by a third button that only appears on equal rounds.
    expect(compare.every((item) => item.allowEqual)).toBe(true);
  });

  it('formats revealed values with Hungarian number formatting or authored text', () => {
    expect(formatValue(10080, 'perc')).toMatch(/^10\s080 perc$/);
    expect(formatValue(4, 'kg', 'kb. 4 kg')).toBe('kb. 4 kg');
  });
});
