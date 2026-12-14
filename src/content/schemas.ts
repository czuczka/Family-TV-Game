import { z } from 'zod';
import { normalizeGuess } from '../games/pixel/guessMatcher';

const stableId = z
  .string()
  .min(1, 'Az azonosító nem lehet üres.')
  .regex(
    /^[a-z0-9][a-z0-9._-]*$/,
    'Az azonosító csak kisbetűt, számot, pontot, _ vagy - jelet tartalmazhat.',
  );

const hungarianText = z.string().trim().min(1, 'A magyar szöveg nem lehet üres.');
const assetId = stableId.describe('assetId');
const optionSchema = z.object({
  id: stableId,
  labelHu: hungarianText,
  assetId: assetId.optional(),
});

const questionBaseShape = {
  id: stableId,
  promptHu: hungarianText,
  difficulty: z.enum(['easy', 'medium', 'hard']),
  tags: z.array(stableId).default([]),
  explanationHu: hungarianText.optional(),
  sources: z.array(z.string().url('A forrásnak érvényes webcímnek kell lennie.')).optional(),
};

const memoryQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('memory'),
    sceneAssetId: assetId,
    observeSeconds: z.number().int().min(5).max(120).default(15),
    questionHu: hungarianText,
    options: z.array(optionSchema).min(2).max(4),
    correctOptionId: stableId,
  })
  .superRefine((question, context) => {
    const ids = question.options.map((option) => option.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'A lehetőségek azonosítóinak különbözniük kell.',
      });
    }
    if (!question.options.some((option) => option.id === question.correctOptionId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['correctOptionId'],
        message: 'A helyes válasz azonosítója nem szerepel a lehetőségek között.',
      });
    }
  });

const sortQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('sort'),
    items: z
      .array(
        optionSchema.extend({
          value: z.number().finite(),
          displayValueHu: hungarianText.optional(),
        }),
      )
      .min(3)
      .max(5),
    direction: z.enum(['ascending', 'descending']),
    unitHu: hungarianText,
  })
  .superRefine((question, context) => {
    const ids = question.items.map((item) => item.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'A sorrendbe rendezendő elemek azonosítóinak különbözniük kell.',
      });
    }
    const values = question.items.map((item) => item.value);
    if (new Set(values).size !== values.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'A sorrendbe rendezendő értékeknek különbözniük kell.',
      });
    }
  });

const comparisonItemSchema = z.object({
  id: stableId,
  labelHu: hungarianText,
  assetId: assetId.optional(),
  value: z.number().finite(),
  displayValueHu: hungarianText.optional(),
});

const compareQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('compare'),
    left: comparisonItemSchema,
    right: comparisonItemSchema,
    relation: z.enum(['left', 'right', 'equal']),
    /** Equality is a valid answer only when the round offers a third, `Ugyanannyi` choice. */
    allowEqual: z.boolean().default(false),
    unitHu: hungarianText,
  })
  .superRefine((question, context) => {
    if (question.relation === 'equal' && !question.allowEqual) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['allowEqual'],
        message: 'Egyenlő értékek esetén harmadik („Ugyanannyi”) választ is fel kell kínálni.',
      });
    }
    if (question.left.id === question.right.id) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['right', 'id'],
        message: 'A két összehasonlított elem azonosítója nem egyezhet.',
      });
    }
    const derived =
      question.left.value === question.right.value
        ? 'equal'
        : question.left.value > question.right.value
          ? 'left'
          : 'right';
    if (question.relation !== derived) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['relation'],
        message: 'A megadott reláció nem egyezik a két értékkel.',
      });
    }
  });

const surveyAnswerSchema = z.object({
  id: stableId,
  labelHu: hungarianText,
  aliasesHu: z.array(hungarianText).default([]),
  points: z.number().int().nonnegative(),
});

const surveyQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('survey'),
    answers: z.array(surveyAnswerSchema).min(3).max(6),
    /** `curated`: answers written for the game, with game points (never claimed percentages). */
    dataKind: z.enum(['curated', 'sourcedSurvey']),
    surveyProvenanceHu: hungarianText.optional(),
    surveyDenominator: z.number().int().positive().optional(),
    surveyDate: z.string().date().optional(),
    maxStrikes: z.number().int().min(1).max(10).default(3),
  })
  .superRefine((question, context) => {
    const ids = question.answers.map((answer) => answer.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['answers'],
        message: 'A válaszok azonosítóinak különbözniük kell.',
      });
    }
    // Every spelling must point at exactly one answer, or a guess could open the wrong slot.
    const owners = new Map<string, string>();
    for (const answer of question.answers) {
      for (const text of [answer.labelHu, ...answer.aliasesHu]) {
        const key = normalizeGuess(text);
        const owner = owners.get(key);
        if (!key || (owner !== undefined && owner !== answer.id)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers'],
            message: `Ez a válaszváltozat nem egyértelmű: „${text}”.`,
          });
        }
        owners.set(key, answer.id);
      }
    }
    if (
      question.dataKind === 'sourcedSurvey' &&
      (!question.surveyProvenanceHu || !question.sources?.length)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['surveyProvenanceHu'],
        message: 'Valódi felmérésnél a forrás és a felmérés leírása is kötelező.',
      });
    }
  });

/**
 * One picture-word: an emoji `symbol` or a local image. `labelHu` names the picture (never the
 * answer); it is the accessible name and the visible fallback when the emoji font lacks a glyph.
 */
const rebusClueSchema = z
  .object({
    symbol: z.string().trim().min(1).max(16).optional(),
    assetId: assetId.optional(),
    labelHu: hungarianText,
  })
  .refine(
    (clue) => Boolean(clue.symbol) !== Boolean(clue.assetId),
    'Egy képelem vagy emoji, vagy helyi kép legyen (pontosan az egyik).',
  );

const rebusQuestionSchema = z.object({
  ...questionBaseShape,
  gameId: z.literal('rebus'),
  clues: z.array(rebusClueSchema).min(1).max(8),
  answerHu: hungarianText,
  aliasesHu: z.array(hungarianText).default([]),
  hintHu: hungarianText.optional(),
  answerAssetId: assetId.optional(),
  categoryHu: hungarianText.optional(),
});

const truthQuestionSchema = z.object({
  ...questionBaseShape,
  gameId: z.literal('truth'),
  claimHu: hungarianText,
  isTrue: z.boolean(),
  assetId: assetId.optional(),
});

const objectQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('object'),
    objectAssetId: assetId,
    answerHu: hungarianText,
    aliasesHu: z.array(hungarianText).default([]),
    hintHu: hungarianText.optional(),
    /** Optional multiple choice; the round stays fully playable by verbal guesses without it. */
    options: z.array(optionSchema).min(2).max(4).optional(),
    correctOptionId: stableId.optional(),
    usageAssetId: assetId.optional(),
    era: z.enum(['retro', 'modern', 'shared']).optional(),
  })
  .superRefine((question, context) => {
    if (!question.options) {
      if (question.correctOptionId) {
        context.addIssue({
          code: 'custom',
          path: ['correctOptionId'],
          message: 'Helyes válasz csak válaszlehetőségek mellett adható meg.',
        });
      }
      return;
    }
    const ids = question.options.map((option) => option.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'A lehetőségek azonosítóinak különbözniük kell.',
      });
    }
    if (!question.correctOptionId || !ids.includes(question.correctOptionId)) {
      context.addIssue({
        code: 'custom',
        path: ['correctOptionId'],
        message: 'Válaszlehetőségek mellett a helyes válasz azonosítója is kell.',
      });
    }
  });

const auctionQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('auction'),
    categoryHu: hungarianText,
    seconds: z.number().int().min(10).max(180).default(30),
    minBid: z.number().int().positive().default(1),
    maxBid: z.number().int().positive().optional(),
    examplesHu: z.array(hungarianText).optional(),
  })
  .superRefine((question, context) => {
    if (question.maxBid !== undefined && question.maxBid < question.minBid) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxBid'],
        message: 'A legnagyobb licit nem lehet kisebb a kezdő licitnél.',
      });
    }
  });

const familyVoteQuestionSchema = z.object({
  ...questionBaseShape,
  gameId: z.literal('family_vote'),
  scenarioHu: hungarianText,
  followUpHu: hungarianText.optional(),
  illustrationAssetId: assetId.optional(),
});

const generationsQuestionSchema = z
  .object({
    ...questionBaseShape,
    gameId: z.literal('generations'),
    era: z.enum(['retro', 'modern', 'shared']),
    format: z.enum(['identify', 'explain']),
    clueAssetId: assetId.optional(),
    clueHu: hungarianText.optional(),
    answerHu: hungarianText,
    aliasesHu: z.array(hungarianText).default([]),
    revealAssetId: assetId.optional(),
  })
  .superRefine((question, context) => {
    if (!question.clueAssetId && !question.clueHu) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['clueHu'],
        message: 'Legalább képes vagy szöveges feladvány szükséges.',
      });
    }
  });

const pixelQuestionSchema = z.object({
  ...questionBaseShape,
  gameId: z.literal('pixel'),
  imageAssetId: assetId,
  answerHu: hungarianText,
  aliasesHu: z.array(hungarianText).default([]),
  categoryHu: hungarianText.optional(),
  revealStages: z.array(z.number().int().min(2).max(4096)).min(2).optional(),
  stageDurationSeconds: z.number().int().min(1).max(120).optional(),
});

export const questionSchema = z.discriminatedUnion('gameId', [
  memoryQuestionSchema,
  sortQuestionSchema,
  compareQuestionSchema,
  surveyQuestionSchema,
  rebusQuestionSchema,
  truthQuestionSchema,
  objectQuestionSchema,
  auctionQuestionSchema,
  familyVoteQuestionSchema,
  generationsQuestionSchema,
  pixelQuestionSchema,
]);

/** `foto:<id>` points at a family photo kept in this browser's local photo library. */
export const LOCAL_PHOTO_PREFIX = 'foto:';
const LOCAL_PHOTO_PATH = /^foto:[a-z0-9][a-z0-9._-]*$/;

export function localPhotoId(path: string): string | null {
  return LOCAL_PHOTO_PATH.test(path) ? path.slice(LOCAL_PHOTO_PREFIX.length) : null;
}

const safeAssetPath = z
  .string()
  .trim()
  .min(1)
  .refine(
    (path) =>
      LOCAL_PHOTO_PATH.test(path) ||
      (!path.startsWith('/') &&
        !path.includes('..') &&
        !path.includes('\\') &&
        !/^[a-z][a-z\d+.-]*:/i.test(path)),
    'Az eszköz útvonala csak biztonságos, relatív helyi útvonal vagy „foto:” hivatkozás lehet.',
  );

export const assetRefSchema = z.object({
  id: assetId,
  path: safeAssetPath,
  altHu: hungarianText,
  credit: hungarianText.optional(),
  license: hungarianText.optional(),
  /** Where a licensed image came from, and its licence text; shown in the image credits list. */
  sourceUrl: z.string().url().optional(),
  licenseUrl: z.string().url().optional(),
});

export const questionPackSchema = z.object({
  schemaVersion: z.literal(1),
  id: stableId,
  titleHu: hungarianText,
  questions: z.array(questionSchema),
  assets: z.array(assetRefSchema),
});

export type GameId = z.infer<typeof questionSchema>['gameId'];
export type Difficulty = z.infer<typeof questionSchema>['difficulty'];
export type Question = z.infer<typeof questionSchema>;
export type QuestionPack = z.infer<typeof questionPackSchema>;
export type AssetRef = z.infer<typeof assetRefSchema>;
export type Option = z.infer<typeof optionSchema>;
export type QuestionOf<G extends GameId> = Extract<Question, { gameId: G }>;
