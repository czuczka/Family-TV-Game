import { parseQuestionPack } from './packLoader';
import familyExampleData from './templates/csaladi-peldacsomag.json';
import templateData from './templates/sablon-csomag.json';

/** Downloadable starting point with one working example for every minigame. */
export const packTemplate = parseQuestionPack(templateData);

/**
 * Neutral family prompts (no names, photos or invented facts) that a family can add with one
 * click, play at once, then export and rewrite with their own details.
 */
export const familyExamplePack = parseQuestionPack(familyExampleData);
