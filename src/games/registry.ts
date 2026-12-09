import type { GameId } from '../content/schemas';

export type GameCapabilities = Readonly<{
  timed: boolean;
  manualScoring: boolean;
  hasCorrectAnswer: boolean;
}>;

export type GameDefinition = Readonly<{
  id: GameId;
  labelHu: string;
  icon: string;
  instructionHu: string;
  capabilities: GameCapabilities;
}>;

export const gameRegistry: Readonly<Record<GameId, GameDefinition>> = {
  memory: {
    id: 'memory',
    labelHu: 'Figyeltél?',
    icon: '👀',
    instructionHu: 'Jegyezzetek meg minél több részletet!',
    capabilities: { timed: true, manualScoring: true, hasCorrectAnswer: true },
  },
  sort: {
    id: 'sort',
    labelHu: 'Rakd sorrendbe!',
    icon: '🔢',
    instructionHu: 'Találjátok meg együtt a helyes sorrendet!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  compare: {
    id: 'compare',
    labelHu: 'Több vagy kevesebb?',
    icon: '⚖️',
    instructionHu: 'Hasonlítsátok össze a két lehetőséget!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  survey: {
    id: 'survey',
    labelHu: 'Mit mondana a többség?',
    icon: '💬',
    instructionHu: 'Találjátok ki a válaszfal elemeit!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  rebus: {
    id: 'rebus',
    labelHu: 'Képbeszéd',
    icon: '🧩',
    instructionHu: 'Fejtsétek meg együtt a képes rejtvényt!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  truth: {
    id: 'truth',
    labelHu: 'Igaz vagy kamu?',
    icon: '🤔',
    instructionHu: 'Döntsétek el, igaz-e az állítás!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  object: {
    id: 'object',
    labelHu: 'Mire való ez?',
    icon: '🔍',
    instructionHu: 'Találjátok ki, mire használják ezt a tárgyat!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  auction: {
    id: 'auction',
    labelHu: 'Ki tud többet?',
    icon: '🙋',
    instructionHu: 'Vállaljátok, hány jó választ tudtok mondani!',
    capabilities: { timed: true, manualScoring: true, hasCorrectAnswer: false },
  },
  family_vote: {
    id: 'family_vote',
    labelHu: 'Kire illik leginkább?',
    icon: '👉',
    instructionHu: 'Mutassatok egyszerre arra, akire legjobban illik!',
    capabilities: { timed: false, manualScoring: false, hasCorrectAnswer: false },
  },
  generations: {
    id: 'generations',
    labelHu: 'Generációk csatája',
    icon: '📼',
    instructionHu: 'Segítsetek egymásnak megfejteni a másik korszakát!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
  pixel: {
    id: 'pixel',
    labelHu: 'Pixeltipp',
    icon: '🟪',
    instructionHu: 'Találjátok ki, mi rejtőzik a pixelek mögött!',
    capabilities: { timed: false, manualScoring: true, hasCorrectAnswer: true },
  },
};

export function getGameDefinition(gameId: GameId): GameDefinition {
  return gameRegistry[gameId];
}

/** Games with a finished round renderer, in setup-tile order: the full V1 roster. */
export const PLAYABLE_GAME_IDS: readonly GameId[] = [
  'memory',
  'sort',
  'compare',
  'truth',
  'rebus',
  'object',
  'pixel',
  'survey',
  'auction',
  'family_vote',
  'generations',
];

export function isPlayableGame(gameId: GameId): boolean {
  return PLAYABLE_GAME_IDS.includes(gameId);
}
