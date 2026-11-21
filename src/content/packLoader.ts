import { questionPackSchema, type QuestionPack } from './schemas';

export class PackValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`A kérdéscsomag hibás:\n${issues.map((issue) => `• ${issue}`).join('\n')}`);
    this.name = 'PackValidationError';
    this.issues = issues;
  }
}

function formatPath(path: PropertyKey[]): string {
  return path.length === 0 ? 'csomag' : path.join('.');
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

    for (const [key, value] of Object.entries(question)) {
      if ((key === 'assetId' || key.endsWith('AssetId')) && typeof value === 'string') {
        if (!assetIds.has(value)) {
          issues.push(`questions.${question.id}.${key}: ismeretlen eszközazonosító: „${value}”.`);
        }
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
  const parsed = questionPackSchema.safeParse(input);

  if (!parsed.success) {
    throw new PackValidationError(
      parsed.error.issues.map((issue) => `${formatPath(issue.path)}: ${issue.message}`),
    );
  }

  const referenceIssues = validateReferences(parsed.data);
  if (referenceIssues.length > 0) {
    throw new PackValidationError(referenceIssues);
  }

  return deepFreeze(parsed.data);
}
