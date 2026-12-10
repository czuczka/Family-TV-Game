import { findJsonErrorOffset, lineAndColumn } from './jsonPosition';
import { PackValidationError, parseQuestionPack } from './packLoader';
import { localPhotoId, type Difficulty, type GameId, type QuestionPack } from './schemas';

/** A text pack this large is far beyond any family pack; anything bigger is refused unread. */
export const MAX_PACK_BYTES = 1_000_000;
export const MAX_PACK_QUESTIONS = 500;
export const SUPPORTED_SCHEMA_VERSION = 1;
/** Long error lists are cut so the screen stays readable; the count is still reported. */
const MAX_LISTED_ISSUES = 12;

export type PackSummary = Readonly<{
  questionCount: number;
  assetCount: number;
  /** Question counts per game and difficulty; games without questions are left out. */
  byGame: Partial<Record<GameId, Record<Difficulty, number>>>;
  /** `foto:` IDs the pack expects in the local photo library. */
  photoIds: readonly string[];
}>;

export type PackImport =
  | Readonly<{
      ok: true;
      pack: Readonly<QuestionPack>;
      summary: PackSummary;
      /** An installed custom pack with the same ID will be replaced. */
      replaces: boolean;
    }>
  | Readonly<{ ok: false; errors: readonly string[] }>;

type ImportContext = Readonly<{
  bundled: readonly Readonly<QuestionPack>[];
  custom: readonly Readonly<QuestionPack>[];
}>;

export function summarizePack(pack: Readonly<QuestionPack>): PackSummary {
  const byGame: Partial<Record<GameId, Record<Difficulty, number>>> = {};
  for (const question of pack.questions) {
    const counts = (byGame[question.gameId] ??= { easy: 0, medium: 0, hard: 0 });
    counts[question.difficulty] += 1;
  }
  const photoIds = new Set<string>();
  for (const asset of pack.assets) {
    const id = localPhotoId(asset.path);
    if (id) photoIds.add(id);
  }
  return {
    questionCount: pack.questions.length,
    assetCount: pack.assets.length,
    byGame,
    photoIds: [...photoIds],
  };
}

function limitIssues(issues: readonly string[]): string[] {
  if (issues.length <= MAX_LISTED_ISSUES) return [...issues];
  return [
    ...issues.slice(0, MAX_LISTED_ISSUES),
    `…és további ${issues.length - MAX_LISTED_ISSUES} hiba.`,
  ];
}

const fail = (errors: readonly string[]): PackImport => ({
  ok: false,
  errors: limitIssues(errors),
});

/** IDs must be unique across every installed pack, so a new pack can never shadow old content. */
function findConflicts(pack: Readonly<QuestionPack>, others: readonly Readonly<QuestionPack>[]) {
  const issues: string[] = [];
  const questionOwners = new Map<string, string>();
  const assetOwners = new Map<string, string>();
  for (const other of others) {
    for (const question of other.questions) questionOwners.set(question.id, other.titleHu);
    for (const asset of other.assets) assetOwners.set(asset.id, other.titleHu);
  }
  for (const question of pack.questions) {
    const owner = questionOwners.get(question.id);
    if (owner) issues.push(`A(z) „${question.id}” kérdésazonosító már szerepel itt: ${owner}.`);
  }
  for (const asset of pack.assets) {
    const owner = assetOwners.get(asset.id);
    if (owner) issues.push(`A(z) „${asset.id}” eszközazonosító már szerepel itt: ${owner}.`);
  }
  return issues;
}

/**
 * Checks an already-parsed JSON value as a new custom pack. Nothing is stored here: the caller
 * shows the preview and saves only after the host confirms.
 */
export function checkPackData(data: unknown, context: ImportContext): PackImport {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return fail(['A fájl nem kérdéscsomag: a legkülső elemnek { } objektumnak kell lennie.']);
  }
  const version = (data as { schemaVersion?: unknown }).schemaVersion;
  if (version === undefined) {
    return fail(['Hiányzik a „schemaVersion” mező (ennél a játéknál az értéke 1).']);
  }
  if (version !== SUPPORTED_SCHEMA_VERSION) {
    return fail([
      `A csomag ${JSON.stringify(version)} sémaverzióval készült, ez a játék csak az ${SUPPORTED_SCHEMA_VERSION}. verziót ismeri.`,
    ]);
  }
  const questions = (data as { questions?: unknown }).questions;
  if (Array.isArray(questions) && questions.length > MAX_PACK_QUESTIONS) {
    return fail([`Egy csomagban legfeljebb ${MAX_PACK_QUESTIONS} kérdés lehet.`]);
  }

  let pack: Readonly<QuestionPack>;
  try {
    pack = parseQuestionPack(data);
  } catch (error) {
    if (error instanceof PackValidationError) return fail(error.issues);
    return fail(['A csomag ellenőrzése nem sikerült.']);
  }
  if (pack.questions.length === 0) {
    return fail(['A csomagban nincs egyetlen kérdés sem.']);
  }
  if (context.bundled.some((bundled) => bundled.id === pack.id)) {
    return fail([`A(z) „${pack.id}” azonosító egy beépített csomagé; adj a csomagnak saját id-t.`]);
  }

  const replaces = context.custom.some((custom) => custom.id === pack.id);
  const others = [...context.bundled, ...context.custom.filter((custom) => custom.id !== pack.id)];
  const conflicts = findConflicts(pack, others);
  if (conflicts.length > 0) return fail(conflicts);

  return { ok: true, pack, summary: summarizePack(pack), replaces };
}

/** Same checks for raw file text, plus the size limit and readable JSON syntax errors. */
export function checkPackText(text: string, context: ImportContext): PackImport {
  if (new TextEncoder().encode(text).length > MAX_PACK_BYTES) {
    return fail([`A fájl túl nagy: legfeljebb ${MAX_PACK_BYTES / 1_000_000} MB lehet.`]);
  }
  if (!text.trim()) return fail(['A fájl üres.']);
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    const detail = error instanceof SyntaxError ? ` (${jsonErrorPosition(source)})` : '';
    return fail([`A fájl nem érvényes JSON${detail}. Ellenőrizd a vesszőket és az idézőjeleket.`]);
  }
  return checkPackData(data, context);
}

function jsonErrorPosition(text: string): string {
  const offset = findJsonErrorOffset(text);
  if (offset < 0) return 'hibás formátum';
  const { line, column } = lineAndColumn(text, offset);
  return `${line}. sor, ${column}. oszlop`;
}

/** Pretty-printed, stable JSON a family can open, edit and import again. */
export function serializePack(pack: Readonly<QuestionPack>): string {
  return `${JSON.stringify(pack, null, 2)}\n`;
}

export function packFileName(pack: Readonly<QuestionPack>): string {
  return `${pack.id}.json`;
}
