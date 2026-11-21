import foundationPackData from './fixtures/foundation-pack.json';
import pixelPackData from './packs/pixel-development-pack.json';
import { parseQuestionPack } from './packLoader';

/** Validation happens as soon as bundled content enters the application boundary. */
export const foundationFixturePack = parseQuestionPack(foundationPackData);
export const pixelDevelopmentPack = parseQuestionPack(pixelPackData);
