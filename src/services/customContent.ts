import { checkPackData } from '../content/packImport';
import type { QuestionPack } from '../content/schemas';

const STORAGE_KEY = 'csaladi-vetelkedo.content.v1';

export type CustomContent = Readonly<{
  /** Imported family packs, already validated. */
  packs: readonly Readonly<QuestionPack>[];
  /** Bundled or custom pack IDs that new sessions skip. */
  disabledPackIds: readonly string[];
}>;

export const EMPTY_CUSTOM_CONTENT: CustomContent = { packs: [], disabledPackIds: [] };

export type LoadedCustomContent = Readonly<{
  content: CustomContent;
  /** Stored packs that no longer pass validation (or clash with others) and were left out. */
  droppedPacks: number;
}>;

/**
 * Every stored pack is validated again on load, one by one, so a damaged or outdated entry is
 * dropped on its own instead of taking the whole library (or the app) down with it.
 */
export function loadCustomContent(
  bundled: readonly Readonly<QuestionPack>[],
  storage: Storage | null = safeLocalStorage(),
): LoadedCustomContent {
  let raw: unknown;
  try {
    const serialized = storage?.getItem(STORAGE_KEY);
    if (!serialized) return { content: EMPTY_CUSTOM_CONTENT, droppedPacks: 0 };
    raw = JSON.parse(serialized);
  } catch {
    return { content: EMPTY_CUSTOM_CONTENT, droppedPacks: 0 };
  }
  if (typeof raw !== 'object' || raw === null) {
    return { content: EMPTY_CUSTOM_CONTENT, droppedPacks: 0 };
  }

  const storedPacks = (raw as { packs?: unknown }).packs;
  const storedDisabled = (raw as { disabledPackIds?: unknown }).disabledPackIds;
  const packs: Readonly<QuestionPack>[] = [];
  let droppedPacks = 0;
  for (const data of Array.isArray(storedPacks) ? storedPacks : []) {
    const result = checkPackData(data, { bundled, custom: packs });
    if (result.ok && !result.replaces) packs.push(result.pack);
    else droppedPacks += 1;
  }

  const knownIds = new Set([...bundled, ...packs].map((pack) => pack.id));
  const disabledPackIds = Array.isArray(storedDisabled)
    ? [...new Set(storedDisabled.filter((id): id is string => typeof id === 'string'))].filter(
        (id) => knownIds.has(id),
      )
    : [];

  return { content: { packs, disabledPackIds }, droppedPacks };
}

/** Returns false when the browser refuses (quota, private mode); the caller keeps the old state. */
export function saveCustomContent(
  content: CustomContent,
  storage: Storage | null = safeLocalStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(content));
    return true;
  } catch {
    return false;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
