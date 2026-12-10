import { playablePacks } from './bundledPacks';
import { PackValidationError } from './packLoader';
import type { AssetRef, GameId, Question, QuestionOf, QuestionPack } from './schemas';

export type ContentCatalog = Readonly<{
  /** Questions new sessions may draw from (enabled packs only). */
  questions: readonly Question[];
  /** Lookups cover every installed pack, so a resumed game survives a pack being switched off. */
  getAsset: (assetId: string) => AssetRef | undefined;
  findQuestion: (questionId: string) => Question | undefined;
}>;

/** Merges validated packs; IDs must stay unique across packs, not only within one. */
export function createCatalog(
  packs: readonly Readonly<QuestionPack>[],
  isEnabled: (packId: string) => boolean = () => true,
): ContentCatalog {
  const issues: string[] = [];
  const questions = new Map<string, Question>();
  const assets = new Map<string, AssetRef>();
  const enabled: Question[] = [];

  for (const pack of packs) {
    for (const asset of pack.assets) {
      if (assets.has(asset.id))
        issues.push(`${pack.id}: ismétlődő eszközazonosító: „${asset.id}”.`);
      assets.set(asset.id, asset);
    }
    const packEnabled = isEnabled(pack.id);
    for (const question of pack.questions) {
      if (questions.has(question.id)) {
        issues.push(`${pack.id}: ismétlődő kérdésazonosító: „${question.id}”.`);
      }
      questions.set(question.id, question);
      if (packEnabled) enabled.push(question);
    }
  }
  if (issues.length > 0) throw new PackValidationError(issues);

  return {
    questions: enabled,
    getAsset: (assetId) => assets.get(assetId),
    findQuestion: (questionId) => questions.get(questionId),
  };
}

export const catalog = createCatalog(playablePacks);

export function questionsOf<G extends GameId>(
  questions: readonly Question[],
  gameId: G,
): QuestionOf<G>[] {
  return questions.filter((question): question is QuestionOf<G> => question.gameId === gameId);
}
