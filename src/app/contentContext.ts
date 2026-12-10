import { createContext, useContext } from 'react';
import { playablePacks } from '../content/bundledPacks';
import { catalog, type ContentCatalog } from '../content/catalog';
import type { PackImport } from '../content/packImport';
import type { QuestionPack } from '../content/schemas';

export type PhotoInfo = Readonly<{ id: string; name: string; size: number; url: string }>;

export type PhotoAddResult = Readonly<{ added: readonly string[]; errors: readonly string[] }>;

export type ContentLibraryValue = Readonly<{
  catalog: ContentCatalog;
  bundledPacks: readonly Readonly<QuestionPack>[];
  customPacks: readonly Readonly<QuestionPack>[];
  disabledPackIds: ReadonlySet<string>;
  /** Stored custom packs left out on load because they no longer validate. */
  droppedPacks: number;
  checkImport: (text: string) => PackImport;
  /** Each change is saved first and applied only if the save worked; `false` = nothing changed. */
  installPack: (pack: Readonly<QuestionPack>) => boolean;
  removePack: (packId: string) => boolean;
  setPackEnabled: (packId: string, enabled: boolean) => boolean;
  photos: readonly PhotoInfo[];
  /** `false`: the browser refused IndexedDB, so photos last only until the page closes. */
  photosPersistent: boolean;
  addPhotos: (files: readonly File[]) => Promise<PhotoAddResult>;
  removePhoto: (photoId: string) => Promise<boolean>;
}>;

export const ContentLibraryContext = createContext<ContentLibraryValue>({
  catalog,
  bundledPacks: playablePacks,
  customPacks: [],
  disabledPackIds: new Set(),
  droppedPacks: 0,
  checkImport: () => ({ ok: false, errors: [] }),
  installPack: () => false,
  removePack: () => false,
  setPackEnabled: () => false,
  photos: [],
  photosPersistent: false,
  addPhotos: () => Promise.resolve({ added: [], errors: [] }),
  removePhoto: () => Promise.resolve(false),
});

export function useContentLibrary(): ContentLibraryValue {
  return useContext(ContentLibraryContext);
}
