import { playablePacks } from '../../src/content/bundledPacks';
import { catalog, createCatalog } from '../../src/content/catalog';
import { PackValidationError } from '../../src/content/packLoader';
import { PLAYABLE_GAME_IDS } from '../../src/games/registry';

/** Every file under public/assets, as Vite sees it (`/public/assets/memory/kert.svg`). */
const publicAssetFiles = new Set(
  Object.keys(import.meta.glob('/public/assets/**/*', { query: '?url' })).map((path) =>
    path.replace(/^\/public\//, ''),
  ),
);

describe('bundled development content', () => {
  it('has at least six questions for every playable game', () => {
    for (const gameId of PLAYABLE_GAME_IDS) {
      const count = catalog.questions.filter((question) => question.gameId === gameId).length;
      expect(count, gameId).toBeGreaterThanOrEqual(6);
    }
  });

  it('can fill a 20-round mixed session and a 5-round kids session', () => {
    expect(catalog.questions.length).toBeGreaterThanOrEqual(20);
    expect(
      catalog.questions.filter((question) => question.difficulty === 'easy').length,
    ).toBeGreaterThanOrEqual(5);
  });

  it('references only local asset files that exist', () => {
    for (const pack of playablePacks) {
      for (const asset of pack.assets) {
        expect(publicAssetFiles.has(asset.path), asset.path).toBe(true);
        expect(asset.credit, asset.id).toBeTruthy();
      }
    }
  });

  it('keeps memory alt text neutral so it cannot leak the answer', () => {
    for (const question of catalog.questions) {
      if (question.gameId !== 'memory') continue;
      const alt = catalog.getAsset(question.sceneAssetId)!.altHu.toLocaleLowerCase('hu-HU');
      for (const option of question.options) {
        expect(alt).not.toContain(option.labelHu.toLocaleLowerCase('hu-HU'));
      }
    }
  });

  it('keeps object alt text neutral and rebus clue labels free of the answer', () => {
    for (const question of catalog.questions) {
      if (question.gameId === 'object') {
        const alt = catalog.getAsset(question.objectAssetId)!.altHu.toLocaleLowerCase('hu-HU');
        for (const answer of [question.answerHu, ...question.aliasesHu]) {
          expect(alt, question.id).not.toContain(answer.toLocaleLowerCase('hu-HU'));
        }
        expect(question.explanationHu, question.id).toBeTruthy();
      }
      if (question.gameId === 'rebus') {
        const labels = question.clues.map((clue) => clue.labelHu.toLocaleLowerCase('hu-HU'));
        expect(labels, question.id).not.toContain(question.answerHu.toLocaleLowerCase('hu-HU'));
      }
    }
  });

  it('has Generációk-tagged content for the themed filter', () => {
    const tagged = catalog.questions.filter((question) => question.tags.includes('generations'));
    expect(tagged.length).toBeGreaterThanOrEqual(5);
  });

  it('gives every truth claim a source for its explanation', () => {
    for (const question of catalog.questions) {
      if (question.gameId !== 'truth') continue;
      expect(question.explanationHu, question.id).toBeTruthy();
      expect(question.sources?.length, question.id).toBeGreaterThan(0);
    }
  });

  it('rejects question or asset IDs that collide across packs', () => {
    expect(() => createCatalog([playablePacks[0], playablePacks[0]])).toThrow(PackValidationError);
  });
});
