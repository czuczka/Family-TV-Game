import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { playablePacks } from '../content/bundledPacks';
import { createCatalog } from '../content/catalog';
import { checkPackText } from '../content/packImport';
import type { QuestionPack } from '../content/schemas';
import {
  loadCustomContent,
  saveCustomContent,
  type CustomContent,
} from '../services/customContent';
import {
  MAX_PHOTOS,
  checkPhotoFile,
  createMemoryPhotoStore,
  getPhotoUrl,
  photoIdFromName,
  registerPhotoUrl,
  revokePhotoUrl,
  type PhotoLibrary,
  type StoredPhoto,
} from '../services/photoLibrary';
import { ContentLibraryContext, type ContentLibraryValue, type PhotoInfo } from './contentContext';

type ContentProviderProps = Readonly<{
  children: ReactNode;
  bundledPacks?: readonly Readonly<QuestionPack>[];
  storage?: Storage | null;
  photoLibrary?: PhotoLibrary;
}>;

function toInfo(photo: StoredPhoto): PhotoInfo {
  const url = getPhotoUrl(photo.id) ?? registerPhotoUrl(photo.id, photo.blob);
  return { id: photo.id, name: photo.name, size: photo.size, url };
}

export function ContentProvider({
  children,
  bundledPacks = playablePacks,
  storage,
  photoLibrary,
}: ContentProviderProps) {
  const [initial] = useState(() => loadCustomContent(bundledPacks, storage));
  const [content, setContent] = useState<CustomContent>(initial.content);
  const [library] = useState<PhotoLibrary>(
    () => photoLibrary ?? { store: createMemoryPhotoStore(), photos: [] },
  );
  const [photos, setPhotos] = useState<readonly PhotoInfo[]>(() => library.photos.map(toInfo));
  // The latest list for async handlers, so two quick additions never reuse one ID. Only the
  // handlers below change the list, and they update this ref together with the state.
  const photosRef = useRef(photos);

  const commit = useCallback(
    (next: CustomContent) => {
      if (!saveCustomContent(next, storage)) return false;
      setContent(next);
      return true;
    },
    [storage],
  );

  const value = useMemo<ContentLibraryValue>(() => {
    const disabledPackIds = new Set(content.disabledPackIds);
    const allPacks = [...bundledPacks, ...content.packs];
    return {
      catalog: createCatalog(allPacks, (packId) => !disabledPackIds.has(packId)),
      bundledPacks,
      customPacks: content.packs,
      disabledPackIds,
      droppedPacks: initial.droppedPacks,
      checkImport: (text) => checkPackText(text, { bundled: bundledPacks, custom: content.packs }),
      installPack: (pack) => {
        const replaced = content.packs.some((custom) => custom.id === pack.id);
        return commit({
          ...content,
          packs: replaced
            ? content.packs.map((custom) => (custom.id === pack.id ? pack : custom))
            : [...content.packs, pack],
        });
      },
      removePack: (packId) =>
        commit({
          packs: content.packs.filter((pack) => pack.id !== packId),
          disabledPackIds: content.disabledPackIds.filter((id) => id !== packId),
        }),
      setPackEnabled: (packId, enabled) =>
        commit({
          ...content,
          disabledPackIds: enabled
            ? content.disabledPackIds.filter((id) => id !== packId)
            : [...new Set([...content.disabledPackIds, packId])],
        }),
      photos,
      photosPersistent: library.store.persistent,
      addPhotos: async (files) => {
        const added: string[] = [];
        const errors: string[] = [];
        for (const file of files) {
          const current = photosRef.current;
          if (current.length >= MAX_PHOTOS) {
            errors.push(`${file.name}: legfeljebb ${MAX_PHOTOS} fotó tárolható.`);
            continue;
          }
          const check = await checkPhotoFile(file);
          if (!check.ok) {
            errors.push(check.error);
            continue;
          }
          const photo: StoredPhoto = {
            id: photoIdFromName(file.name, new Set(current.map((info) => info.id))),
            name: file.name,
            type: check.type,
            size: file.size,
            addedAt: new Date().toISOString(),
            blob: file,
          };
          try {
            await library.store.put(photo);
          } catch {
            errors.push(`${file.name}: nem sikerült elmenteni (lehet, hogy betelt a tárhely).`);
            continue;
          }
          const next = [...photosRef.current, toInfo(photo)];
          photosRef.current = next;
          setPhotos(next);
          added.push(photo.id);
        }
        return { added, errors };
      },
      removePhoto: async (photoId) => {
        try {
          await library.store.remove(photoId);
        } catch {
          return false;
        }
        revokePhotoUrl(photoId);
        const next = photosRef.current.filter((photo) => photo.id !== photoId);
        photosRef.current = next;
        setPhotos(next);
        return true;
      },
    };
  }, [bundledPacks, commit, content, initial.droppedPacks, library, photos]);

  return <ContentLibraryContext.Provider value={value}>{children}</ContentLibraryContext.Provider>;
}
