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
});
