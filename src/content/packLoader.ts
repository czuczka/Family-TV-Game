import { z } from 'zod';
import { collectAssetIds } from './assetRefs';
import { questionPackSchema, type QuestionPack } from './schemas';

/** Zod's own messages (wrong type, missing field, unknown enum value) in Hungarian. */
const hungarianErrors = z.locales.hu().localeError;

export class PackValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`A kérdéscsomag hibás:\n${issues.map((issue) => `• ${issue}`).join('\n')}`);
    this.name = 'PackValidationError';
    this.issues = issues;
  }
}

/** `questions.3.answerHu`, plus the question's own ID when it has one, so authors find it fast. */
function formatPath(path: PropertyKey[], input: unknown): string {
  if (path.length === 0) return 'csomag';
  const text = path.map(String).join('.');
  if (path[0] !== 'questions' || typeof path[1] !== 'number') return text;
  const questions = (input as { questions?: unknown } | null)?.questions;
  const question = Array.isArray(questions) ? (questions[path[1]] as unknown) : undefined;
  const id = (question as { id?: unknown } | null | undefined)?.id;
  return typeof id === 'string' && id ? `${text} (${id})` : text;
}

function validateReferences(pack: QuestionPack): string[] {
  const issues: string[] = [];
  const questionIds = new Set<string>();
  const assetIds = new Set<string>();

  for (const asset of pack.assets) {
    if (assetIds.has(asset.id)) {
      issues.push(`assets: többször szerepel ez az eszközazonosító: „${asset.id}”.`);
    }
    assetIds.add(asset.id);
  }

  for (const question of pack.questions) {
    if (questionIds.has(question.id)) {
      issues.push(`questions: többször szerepel ez a kérdésazonosító: „${question.id}”.`);
    }
    questionIds.add(question.id);

    for (const value of collectAssetIds(question)) {
      if (!assetIds.has(value)) {
        issues.push(`questions.${question.id}: ismeretlen eszközazonosító: „${value}”.`);
      }
    }
  }

  return issues;
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

export function parseQuestionPack(input: unknown): Readonly<QuestionPack> {
  const parsed = questionPackSchema.safeParse(input, { error: hungarianErrors });

  if (!parsed.success) {
    throw new PackValidationError(
      parsed.error.issues.map((issue) => `${formatPath(issue.path, input)}: ${issue.message}`),
    );
  }

  const referenceIssues = validateReferences(parsed.data);
  if (referenceIssues.length > 0) {
    throw new PackValidationError(referenceIssues);
  }

  return deepFreeze(parsed.data);
}
