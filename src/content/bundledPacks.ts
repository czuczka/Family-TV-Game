import foundationPackData from './fixtures/foundation-pack.json';
import comparePackData from './packs/compare-development-pack.json';
import memoryPackData from './packs/memory-development-pack.json';
import pixelPackData from './packs/pixel-development-pack.json';
import sortPackData from './packs/sort-development-pack.json';
import truthPackData from './packs/truth-development-pack.json';
import { parseQuestionPack } from './packLoader';

/** Validation happens as soon as bundled content enters the application boundary. */
export const foundationFixturePack = parseQuestionPack(foundationPackData);
export const pixelDevelopmentPack = parseQuestionPack(pixelPackData);
export const memoryDevelopmentPack = parseQuestionPack(memoryPackData);
export const sortDevelopmentPack = parseQuestionPack(sortPackData);
export const compareDevelopmentPack = parseQuestionPack(comparePackData);
export const truthDevelopmentPack = parseQuestionPack(truthPackData);

/** Packs that feed real sessions (the foundation fixture is test-only). */
export const playablePacks = [
  pixelDevelopmentPack,
  memoryDevelopmentPack,
  sortDevelopmentPack,
  compareDevelopmentPack,
  truthDevelopmentPack,
] as const;
