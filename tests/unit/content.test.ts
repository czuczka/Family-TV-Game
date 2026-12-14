import { playablePacks } from '../../src/content/bundledPacks';
import { catalog, createCatalog } from '../../src/content/catalog';
import { PackValidationError } from '../../src/content/packLoader';
import type { GameId } from '../../src/content/schemas';
import { createSchedule } from '../../src/engine/scheduler';
import { PLAYABLE_GAME_IDS } from '../../src/games/registry';

/** Every file under public/assets, as Vite sees it (`/public/assets/memory/kert.jpg`). */
const publicAssetFiles = new Set(
  Object.keys(import.meta.glob('/public/assets/**/*', { query: '?url' })).map((path) =>
    path.replace(/^\/public\//, ''),
  ),
);

/** Milestone 7 release minimums per game (MILESTONES.md, content target). */
const RELEASE_MINIMUMS: Record<GameId, number> = {
  memory: 60,
  sort: 60,
  compare: 60,
  survey: 60,
  rebus: 60,
  truth: 60,
  object: 60,
  auction: 60,
  family_vote: 60,
  generations: 60,
  pixel: 60,
};

describe('bundled content', () => {
  it('meets the per-game release minimums and the 660-prompt total', () => {
    for (const gameId of PLAYABLE_GAME_IDS) {
      const count = catalog.questions.filter((question) => question.gameId === gameId).length;
      expect(count, gameId).toBeGreaterThanOrEqual(RELEASE_MINIMUMS[gameId]);
    }
    expect(catalog.questions.length).toBeGreaterThanOrEqual(660);
  });

  it('has easy prompts in every game and a roughly 40/40/20 difficulty mix', () => {
    for (const gameId of PLAYABLE_GAME_IDS) {
      const easy = catalog.questions.filter(
        (question) => question.gameId === gameId && question.difficulty === 'easy',
      );
      expect(easy.length, gameId).toBeGreaterThanOrEqual(3);
    }
    const share = (difficulty: string) =>
      catalog.questions.filter((question) => question.difficulty === difficulty).length /
      catalog.questions.length;
    expect(share('easy')).toBeGreaterThanOrEqual(0.35);
    expect(share('easy')).toBeLessThanOrEqual(0.45);
    expect(share('medium')).toBeGreaterThanOrEqual(0.35);
    expect(share('medium')).toBeLessThanOrEqual(0.45);
    expect(share('hard')).toBeGreaterThanOrEqual(0.15);
    expect(share('hard')).toBeLessThanOrEqual(0.25);
  });

  it('fills a 20-round Családi session with every game and no repeats, for many seeds', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const schedule = createSchedule(catalog.questions, {
        gameIds: PLAYABLE_GAME_IDS,
        difficulty: 'family',
        roundCount: 20,
        seed,
      });
      expect(schedule, `seed ${seed}`).toHaveLength(20);
      expect(new Set(schedule).size, `seed ${seed}`).toBe(20);
    }
  });

  it('fills 20-round kids and adult sessions too', () => {
    for (const difficulty of ['kids', 'adult'] as const) {
      const schedule = createSchedule(catalog.questions, {
        gameIds: PLAYABLE_GAME_IDS,
        difficulty,
        roundCount: 20,
        seed: 7,
      });
      expect(new Set(schedule).size, difficulty).toBe(20);
    }
  });

  it('keeps every prompt ID distinct', () => {
    const ids = catalog.questions.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('cites a source for every medium or hard factual prompt', () => {
    for (const question of catalog.questions) {
      if (!['sort', 'compare', 'truth', 'object'].includes(question.gameId)) continue;
      if (question.difficulty === 'easy') continue;
      expect(question.sources?.length, question.id).toBeGreaterThan(0);
    }
  });

  it('labels every survey board as curated or sourced, never as bare statistics', () => {
    for (const question of catalog.questions) {
      if (question.gameId !== 'survey') continue;
      expect(['curated', 'sourcedSurvey'], question.id).toContain(question.dataKind);
      if (question.dataKind === 'curated') {
        expect(question.surveyDenominator, question.id).toBeUndefined();
      }
    }
  });

  it('references only local asset files that exist', () => {
    for (const pack of playablePacks) {
      for (const asset of pack.assets) {
        expect(publicAssetFiles.has(asset.path), asset.path).toBe(true);
        expect(asset.credit, asset.id).toBeTruthy();
        expect(asset.license, asset.id).toBeTruthy();
      }
    }
  });

  it('records author, licence and source page for every bundled photo', () => {
    const allowed = /^(Public domain|CC0|CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0))/;
    for (const pack of playablePacks) {
      for (const asset of pack.assets) {
        if (!asset.path.endsWith('.jpg')) continue;
        expect(asset.license, asset.id).toMatch(allowed);
        expect(asset.credit, asset.id).toMatch(/^Fotó: .+ \(Wikimedia Commons\)/);
        expect(asset.sourceUrl, asset.id).toMatch(
          /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
        );
        if (asset.license!.startsWith('CC BY')) expect(asset.licenseUrl, asset.id).toBeTruthy();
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
