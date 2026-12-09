import foundationPackData from './fixtures/foundation-pack.json';
import auctionPackData from './packs/auction-development-pack.json';
import comparePackData from './packs/compare-development-pack.json';
import familyVotePackData from './packs/family-vote-development-pack.json';
import generationsPackData from './packs/generations-development-pack.json';
import memoryPackData from './packs/memory-development-pack.json';
import objectPackData from './packs/object-development-pack.json';
import pixelPackData from './packs/pixel-development-pack.json';
import rebusPackData from './packs/rebus-development-pack.json';
import sortPackData from './packs/sort-development-pack.json';
import surveyPackData from './packs/survey-development-pack.json';
import truthPackData from './packs/truth-development-pack.json';
import { parseQuestionPack } from './packLoader';

/** Validation happens as soon as bundled content enters the application boundary. */
export const foundationFixturePack = parseQuestionPack(foundationPackData);
export const pixelDevelopmentPack = parseQuestionPack(pixelPackData);
export const memoryDevelopmentPack = parseQuestionPack(memoryPackData);
export const sortDevelopmentPack = parseQuestionPack(sortPackData);
export const compareDevelopmentPack = parseQuestionPack(comparePackData);
export const truthDevelopmentPack = parseQuestionPack(truthPackData);
export const rebusDevelopmentPack = parseQuestionPack(rebusPackData);
export const objectDevelopmentPack = parseQuestionPack(objectPackData);
export const surveyDevelopmentPack = parseQuestionPack(surveyPackData);
export const auctionDevelopmentPack = parseQuestionPack(auctionPackData);
export const familyVoteDevelopmentPack = parseQuestionPack(familyVotePackData);
export const generationsDevelopmentPack = parseQuestionPack(generationsPackData);

/** Packs that feed real sessions (the foundation fixture is test-only). */
export const playablePacks = [
  pixelDevelopmentPack,
  memoryDevelopmentPack,
  sortDevelopmentPack,
  compareDevelopmentPack,
  truthDevelopmentPack,
  rebusDevelopmentPack,
  objectDevelopmentPack,
  surveyDevelopmentPack,
  auctionDevelopmentPack,
  familyVoteDevelopmentPack,
  generationsDevelopmentPack,
] as const;
