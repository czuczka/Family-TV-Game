import { readBlobBytes } from './fileRead';

/**
 * Family photos stay in this browser: blobs live in IndexedDB (or, when that is unavailable, in
 * memory for this visit only) and are shown through object URLs that are revoked as soon as a
 * photo is removed or replaced (the browser frees the rest when the page closes). Nothing here
 * ever touches the network.
 */

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS = 100;

export type StoredPhoto = Readonly<{
  id: string;
  name: string;
  type: PhotoType;
  size: number;
  addedAt: string;
  blob: Blob;
}>;

export interface PhotoStore {
  /** `true` when photos survive a reload; `false` means session-only (must be disclosed). */
  readonly persistent: boolean;
  list(): Promise<StoredPhoto[]>;
  put(photo: StoredPhoto): Promise<void>;
  remove(id: string): Promise<void>;
}

/** File signatures, so a renamed file (an SVG or a script called `.jpg`) is refused. */
const SIGNATURES: ReadonlyArray<{ type: PhotoType; matches: (bytes: Uint8Array) => boolean }> = [
  { type: 'image/jpeg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    type: 'image/png',
    matches: (b) =>
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => b[index] === value),
  },
  {
    type: 'image/webp',
    matches: (b) =>
      String.fromCharCode(...b.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...b.slice(8, 12)) === 'WEBP',
  },
];

async function readHeader(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await readBlobBytes(file.slice(0, 16)));
}

export type PhotoCheck =
  | Readonly<{ ok: true; type: PhotoType }>
  | Readonly<{ ok: false; error: string }>;

export async function checkPhotoFile(file: File): Promise<PhotoCheck> {
  if (!PHOTO_TYPES.includes(file.type as PhotoType)) {
    return { ok: false, error: `${file.name}: csak JPG, PNG vagy WebP kép tölthető be.` };
  }
  if (file.size === 0) return { ok: false, error: `${file.name}: a fájl üres.` };
  if (file.size > MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: `${file.name}: túl nagy (legfeljebb ${MAX_PHOTO_BYTES / 1024 / 1024} MB lehet).`,
    };
  }
  const header = await readHeader(file);
  const detected = SIGNATURES.find((signature) => signature.matches(header))?.type;
  if (!detected) {
    return { ok: false, error: `${file.name}: a fájl tartalma nem JPG, PNG vagy WebP kép.` };
  }
  return { ok: true, type: detected };
}

/** `Nagyi a Balatonnál.JPG` → `nagyi-a-balatonnal`, unique among `taken`. */
export function photoIdFromName(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'foto';
  let id = base;
  for (let suffix = 2; taken.has(id); suffix += 1) id = `${base}-${suffix}`;
  return id;
}

// ---------- Object URL registry ----------

const urls = new Map<string, string>();

export function registerPhotoUrl(id: string, blob: Blob): string {
  revokePhotoUrl(id);
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}

export function revokePhotoUrl(id: string): void {
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
}

export function revokeAllPhotoUrls(): void {
  for (const id of [...urls.keys()]) revokePhotoUrl(id);
}

export function getPhotoUrl(id: string): string | undefined {
  return urls.get(id);
}

// ---------- Stores ----------

export function createMemoryPhotoStore(): PhotoStore {
  const photos = new Map<string, StoredPhoto>();
  return {
    persistent: false,
    list: () => Promise.resolve([...photos.values()]),
    put: (photo) => {
      photos.set(photo.id, photo);
      return Promise.resolve();
    },
    remove: (id) => {
      photos.delete(id);
      return Promise.resolve();
    },
  };
}

const DB_NAME = 'csaladi-vetelkedo-photos';
const STORE_NAME = 'photos';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE_NAME)) {
        open.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error ?? new Error('IndexedDB open failed'));
    open.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}

function createIndexedDbPhotoStore(db: IDBDatabase): PhotoStore {
  const run = async <T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ) => {
    const transaction = db.transaction(STORE_NAME, mode);
    // Listen before the request runs, so a fast commit is never missed.
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB write failed'));
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB write aborted'));
    });
    const result = await request(action(transaction.objectStore(STORE_NAME)));
    await done;
    return result;
  };
  return {
    persistent: true,
    list: async () => (await run('readonly', (store) => store.getAll())) as StoredPhoto[],
    put: async (photo) => {
      await run('readwrite', (store) => store.put(photo));
    },
    remove: async (id) => {
      await run('readwrite', (store) => store.delete(id));
    },
  };
}

/** IndexedDB when the browser allows it (not in some private modes), memory otherwise. */
export async function openPhotoStore(): Promise<PhotoStore> {
  try {
    if (typeof indexedDB === 'undefined') return createMemoryPhotoStore();
    return createIndexedDbPhotoStore(await openDatabase());
  } catch {
    return createMemoryPhotoStore();
  }
}

export type PhotoLibrary = Readonly<{ store: PhotoStore; photos: readonly StoredPhoto[] }>;

/**
 * Opens the store and registers a URL for every saved photo before the first render, so family
 * pictures are ready when a round needs them. Gives up after `timeoutMs` (session-only fallback).
 */
export async function loadPhotoLibrary(timeoutMs = 2000): Promise<PhotoLibrary> {
  const fallback = (): PhotoLibrary => ({ store: createMemoryPhotoStore(), photos: [] });
  const timeout = new Promise<PhotoLibrary>((resolve) =>
    window.setTimeout(() => resolve(fallback()), timeoutMs),
  );
  const load = (async (): Promise<PhotoLibrary> => {
    try {
      const store = await openPhotoStore();
      const photos = (await store.list()).filter(
        (photo) => photo && typeof photo.id === 'string' && photo.blob instanceof Blob,
      );
      return { store, photos };
    } catch {
      return fallback();
    }
  })();
  const library = await Promise.race([load, timeout]);
  for (const photo of library.photos) registerPhotoUrl(photo.id, photo.blob);
  return library;
}
