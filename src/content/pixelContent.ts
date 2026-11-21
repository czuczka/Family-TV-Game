import { pixelDevelopmentPack } from './bundledPacks';
import type { AssetRef, Question } from './schemas';

export const pixelQuestions = pixelDevelopmentPack.questions.filter(
  (question): question is Extract<Question, { gameId: 'pixel' }> => question.gameId === 'pixel',
);

export function getPixelAsset(assetId: string): AssetRef {
  const asset = pixelDevelopmentPack.assets.find((candidate) => candidate.id === assetId);
  if (!asset) throw new Error(`Hiányzó Pixeltipp kép: ${assetId}`);
  return asset;
}
