import { foundationFixturePack } from '../../src/content/bundledPacks';
import fixturePack from '../../src/content/fixtures/foundation-pack.json';
import { PackValidationError, parseQuestionPack } from '../../src/content/packLoader';

describe('parseQuestionPack', () => {
  it('accepts and freezes the foundation fixture', () => {
    const pack = foundationFixturePack;

    expect(pack.titleHu).toBe('Alapozó tesztcsomag');
    expect(pack.questions).toHaveLength(2);
    expect(Object.isFrozen(pack.questions[0])).toBe(true);
  });

  it('returns a useful Hungarian path and message for invalid content', () => {
    const invalidPack = {
      ...fixturePack,
      questions: [{ ...fixturePack.questions[0], difficulty: 'lehetetlen' }],
    };

    expect(() => parseQuestionPack(invalidPack)).toThrow(PackValidationError);
    expect(() => parseQuestionPack(invalidPack)).toThrow(/questions\.0\.difficulty/);
    expect(() => parseQuestionPack(invalidPack)).toThrow(/easy.*medium.*hard/);
  });

  it('rejects a question that references an unknown local asset', () => {
    const invalidPack = {
      schemaVersion: 1,
      id: 'bad-reference',
      titleHu: 'Hibás hivatkozás',
      questions: [
        {
          id: 'missing-picture',
          gameId: 'pixel',
          promptHu: 'Mi van a képen?',
          difficulty: 'easy',
          tags: [],
          imageAssetId: 'not-in-manifest',
          answerHu: 'Valami',
          aliasesHu: [],
        },
      ],
      assets: [],
    };

    expect(() => parseQuestionPack(invalidPack)).toThrow(/ismeretlen eszközazonosító/);
  });

  it('checks nested asset references such as image clues', () => {
    const pack = {
      schemaVersion: 1,
      id: 'nested-reference',
      titleHu: 'Beágyazott hivatkozás',
      questions: [
        {
          id: 'rebus-kep',
          gameId: 'rebus',
          promptHu: 'Mit jelentenek a képek?',
          difficulty: 'easy',
          clues: [{ assetId: 'nincs-ilyen', labelHu: 'kép' }],
          answerHu: 'Valami',
        },
      ],
      assets: [],
    };
    expect(() => parseQuestionPack(pack)).toThrow(/rebus-kep: ismeretlen eszközazonosító/);
  });

  it('requires a clue to be either an emoji or an image, and options to name the answer', () => {
    const base = {
      schemaVersion: 1,
      id: 'bad-shapes',
      titleHu: 'Hibás formák',
      assets: [{ id: 'targy', path: 'assets/object/floppy.svg', altHu: 'Tárgy' }],
    };
    const rebus = {
      id: 'rebus-ures',
      gameId: 'rebus',
      promptHu: 'Mi ez?',
      difficulty: 'easy',
      clues: [{ labelHu: 'semmi' }],
      answerHu: 'Semmi',
    };
    const object = {
      id: 'object-rossz',
      gameId: 'object',
      promptHu: 'Mire való?',
      difficulty: 'easy',
      objectAssetId: 'targy',
      answerHu: 'Adattárolás',
      options: [
        { id: 'a', labelHu: 'Egy' },
        { id: 'b', labelHu: 'Kettő' },
      ],
      correctOptionId: 'c',
    };
    expect(() => parseQuestionPack({ ...base, questions: [rebus] })).toThrow(PackValidationError);
    expect(() => parseQuestionPack({ ...base, questions: [object] })).toThrow(/correctOptionId/);
  });
});
