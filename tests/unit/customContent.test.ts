import { playablePacks } from '../../src/content/bundledPacks';
import { createCatalog } from '../../src/content/catalog';
import { findJsonErrorOffset } from '../../src/content/jsonPosition';
import {
  MAX_PACK_BYTES,
  checkPackData,
  checkPackText,
  serializePack,
  summarizePack,
} from '../../src/content/packImport';
import { familyExamplePack, packTemplate } from '../../src/content/templates';
import { PLAYABLE_GAME_IDS } from '../../src/games/registry';
import { MISSING_IMAGE_URL, resolveAssetPath } from '../../src/services/assets';
import { loadCustomContent, saveCustomContent } from '../../src/services/customContent';
import {
  MAX_PHOTO_BYTES,
  checkPhotoFile,
  getPhotoUrl,
  photoIdFromName,
  registerPhotoUrl,
  revokePhotoUrl,
} from '../../src/services/photoLibrary';

const CONTENT_KEY = 'csaladi-vetelkedo.content.v1';
const context = { bundled: playablePacks, custom: [] };

function pack(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    id: 'teszt-csalad',
    titleHu: 'Teszt család',
    questions: [
      {
        id: 'teszt-szavazas',
        gameId: 'family_vote',
        promptHu: 'Kire illik leginkább?',
        difficulty: 'easy',
        tags: [],
        scenarioHu: 'Ki ébred a legkorábban?',
      },
    ],
    assets: [],
    ...overrides,
  };
}

function pixelQuestion(assetId: string, id = 'teszt-pixel') {
  return {
    id,
    gameId: 'pixel',
    promptHu: 'Mi van a képen?',
    difficulty: 'medium',
    tags: [],
    imageAssetId: assetId,
    answerHu: 'Kert',
  };
}

function errorsOf(result: ReturnType<typeof checkPackData>): string {
  expect(result.ok).toBe(false);
  return result.ok ? '' : result.errors.join('\n');
}

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('pack import checks', () => {
  it('accepts a valid pack and previews counts by game and difficulty', () => {
    const result = checkPackData(
      pack({
        questions: [
          ...pack().questions,
          { ...pack().questions[0], id: 'teszt-szavazas-2', difficulty: 'hard' },
          pixelQuestion('kert-foto'),
        ],
        assets: [{ id: 'kert-foto', path: 'foto:kert', altHu: 'Kerti fotó' }],
      }),
      context,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.replaces).toBe(false);
    expect(result.summary.questionCount).toBe(3);
    expect(result.summary.byGame.family_vote).toEqual({ easy: 1, medium: 0, hard: 1 });
    expect(result.summary.byGame.pixel).toEqual({ easy: 0, medium: 1, hard: 0 });
    expect(result.summary.byGame.memory).toBeUndefined();
    expect(result.summary.photoIds).toEqual(['kert']);
  });

  it('explains malformed JSON with a position and never throws', () => {
    const errors = errorsOf(checkPackText('{\n  "schemaVersion": 1,\n  "id": \n}', context));
    expect(errors).toMatch(/nem érvényes JSON/);
    expect(errors).toContain('4. sor, 1. oszlop');
    expect(errorsOf(checkPackText('{"a": [1, 2,]}', context))).toContain('1. sor, 13. oszlop');
    expect(errorsOf(checkPackText('{"a": "b"} x', context))).toContain('1. sor, 12. oszlop');
    expect(errorsOf(checkPackText('   ', context))).toMatch(/üres/);
    expect(errorsOf(checkPackText('[1, 2]', context))).toMatch(/objektum/);
    expect(errorsOf(checkPackText('null', context))).toMatch(/objektum/);
  });

  it('locates nothing in valid JSON', () => {
    expect(findJsonErrorOffset(serializePack(packTemplate))).toBe(-1);
    expect(findJsonErrorOffset('{"a": "\\"", "b": [-1.5e3, true, null, {}]}')).toBe(-1);
  });

  it('accepts a UTF-8 byte order mark at the start of the file', () => {
    expect(checkPackText(String.fromCharCode(0xfeff) + JSON.stringify(pack()), context).ok).toBe(
      true,
    );
  });

  it('reports missing and mismatched schema versions in Hungarian', () => {
    const withoutVersion: Record<string, unknown> = pack();
    delete withoutVersion.schemaVersion;
    expect(errorsOf(checkPackData(withoutVersion, context))).toMatch(/Hiányzik.*schemaVersion/);
    expect(errorsOf(checkPackData(pack({ schemaVersion: 2 }), context))).toMatch(
      /2 sémaverzióval készült.*1\. verziót/,
    );
    expect(errorsOf(checkPackData(pack({ schemaVersion: '1' }), context))).toMatch(/sémaverzió/);
  });

  it('turns schema errors into Hungarian messages that name the question', () => {
    const broken = pack({
      questions: [{ ...pack().questions[0], scenarioHu: undefined, difficulty: 'nagyon' }],
    });
    const errors = errorsOf(checkPackData(broken, context));
    expect(errors).toMatch(/questions\.0\.scenarioHu \(teszt-szavazas\)/);
    expect(errors).toMatch(/questions\.0\.difficulty \(teszt-szavazas\)/);
    expect(errors).not.toMatch(/Invalid|expected|Required/);
  });

  it('refuses oversized files, too many questions and empty packs', () => {
    expect(errorsOf(checkPackText(' '.repeat(MAX_PACK_BYTES + 1), context))).toMatch(/túl nagy/);
    const many = Array.from({ length: 501 }, (_, index) => ({
      ...pack().questions[0],
      id: `q-${index}`,
    }));
    expect(errorsOf(checkPackData(pack({ questions: many }), context))).toMatch(/legfeljebb 500/);
    expect(errorsOf(checkPackData(pack({ questions: [] }), context))).toMatch(/nincs egyetlen/);
  });

  it('rejects duplicate question and asset IDs inside one pack', () => {
    const errors = errorsOf(
      checkPackData(
        pack({
          questions: [pixelQuestion('kep', 'dupla'), pixelQuestion('kep', 'dupla')],
          assets: [
            { id: 'kep', path: 'assets/pixel/bagoly.svg', altHu: 'Rajz' },
            { id: 'kep', path: 'assets/pixel/bagoly.svg', altHu: 'Rajz' },
          ],
        }),
        context,
      ),
    );
    expect(errors).toMatch(/kérdésazonosító: „dupla”/);
    expect(errors).toMatch(/eszközazonosító: „kep”/);
  });

  it('rejects IDs that already exist in bundled or other custom packs', () => {
    const bundledQuestion = playablePacks[0].questions[0];
    const bundledAsset = playablePacks[0].assets[0];
    const errors = errorsOf(
      checkPackData(
        pack({
          questions: [{ ...pack().questions[0], id: bundledQuestion.id }],
          assets: [{ ...bundledAsset }],
        }),
        context,
      ),
    );
    expect(errors).toContain(`„${bundledQuestion.id}” kérdésazonosító már szerepel`);
    expect(errors).toContain(`„${bundledAsset.id}” eszközazonosító már szerepel`);
    expect(errorsOf(checkPackData(pack({ id: playablePacks[1].id }), context))).toMatch(
      /beépített csomagé/,
    );

    const installed = checkPackData(pack({ id: 'masik' }), context);
    if (!installed.ok) throw new Error('setup');
    const clash = checkPackData(pack(), { bundled: playablePacks, custom: [installed.pack] });
    expect(errorsOf(clash)).toMatch(/már szerepel itt: Teszt család/);
  });

  it('marks a pack with the same ID as a replacement, ignoring its own old IDs', () => {
    const first = checkPackData(pack(), context);
    if (!first.ok) throw new Error('setup');
    const again = checkPackData(pack({ titleHu: 'Új cím' }), {
      bundled: playablePacks,
      custom: [first.pack],
    });
    expect(again.ok && again.replaces).toBe(true);
  });

  it('rejects unsafe asset paths and missing references', () => {
    for (const path of [
      'https://example.com/kep.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      '/etc/passwd',
      '../titok.png',
      'assets\\kep.png',
      'foto:../kert',
      'foto:',
    ]) {
      const errors = errorsOf(
        checkPackData(
          pack({
            questions: [pixelQuestion('kep')],
            assets: [{ id: 'kep', path, altHu: 'Kép' }],
          }),
          context,
        ),
      );
      expect(errors, path).toMatch(/biztonságos, relatív helyi útvonal/);
    }
    expect(errorsOf(checkPackData(pack({ questions: [pixelQuestion('nincs')] }), context))).toMatch(
      /ismeretlen eszközazonosító: „nincs”/,
    );
  });

  it('keeps markup in imported text as plain data', () => {
    const result = checkPackData(pack({ titleHu: '<img src=x onerror="alert(1)">' }), context);
    expect(result.ok && result.pack.titleHu).toBe('<img src=x onerror="alert(1)">');
  });

  it('serializes packs so an export imports again unchanged', () => {
    const exported = serializePack(familyExamplePack);
    const result = checkPackText(exported, context);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack).toEqual(familyExamplePack);
  });
});

describe('template and family example pack', () => {
  it('the template has a valid example for every minigame and imports cleanly', () => {
    const games = new Set(packTemplate.questions.map((question) => question.gameId));
    expect([...games].sort()).toEqual([...PLAYABLE_GAME_IDS].sort());
    expect(checkPackText(serializePack(packTemplate), context).ok).toBe(true);
  });

  it('the family example pack is neutral and imports next to the template', () => {
    const template = checkPackData(packTemplate, context);
    if (!template.ok) throw new Error('setup');
    const result = checkPackData(familyExamplePack, {
      bundled: playablePacks,
      custom: [template.pack],
    });
    expect(result.ok).toBe(true);
    expect(familyExamplePack.assets).toEqual([]);
    expect(summarizePack(familyExamplePack).questionCount).toBeGreaterThanOrEqual(10);
  });
});

describe('custom content storage', () => {
  it('saves and restores packs and disabled pack IDs', () => {
    const storage = memoryStorage();
    expect(
      saveCustomContent(
        {
          packs: [familyExamplePack],
          disabledPackIds: [familyExamplePack.id, 'pixel-development'],
        },
        storage,
      ),
    ).toBe(true);
    const loaded = loadCustomContent(playablePacks, storage);
    expect(loaded.droppedPacks).toBe(0);
    expect(loaded.content.packs).toEqual([familyExamplePack]);
    expect(loaded.content.disabledPackIds).toContain(familyExamplePack.id);
  });

  it('drops only the damaged entries and unknown disabled IDs', () => {
    const storage = memoryStorage({
      [CONTENT_KEY]: JSON.stringify({
        packs: [familyExamplePack, { schemaVersion: 9 }, familyExamplePack, 'szemét'],
        disabledPackIds: ['nem-letezik', 42, familyExamplePack.id],
      }),
    });
    const loaded = loadCustomContent(playablePacks, storage);
    expect(loaded.content.packs.map((entry) => entry.id)).toEqual([familyExamplePack.id]);
    expect(loaded.droppedPacks).toBe(3);
    expect(loaded.content.disabledPackIds).toEqual([familyExamplePack.id]);
  });

  it('ignores unreadable storage and reports a failed save', () => {
    const storage = memoryStorage({ [CONTENT_KEY]: '{nem json' });
    expect(loadCustomContent(playablePacks, storage).content.packs).toEqual([]);
    const full = memoryStorage();
    full.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    expect(saveCustomContent({ packs: [], disabledPackIds: [] }, full)).toBe(false);
    expect(saveCustomContent({ packs: [], disabledPackIds: [] }, null)).toBe(false);
  });

  it('a disabled pack leaves new sessions but stays available for lookups', () => {
    const catalog = createCatalog(
      [...playablePacks, familyExamplePack],
      (id) => id !== familyExamplePack.id,
    );
    const familyQuestion = familyExamplePack.questions[0];
    expect(catalog.questions).not.toContain(familyQuestion);
    expect(catalog.findQuestion(familyQuestion.id)).toBe(familyQuestion);
  });
});

describe('local photos', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');

  it('accepts real JPG, PNG and WebP files', async () => {
    expect(await checkPhotoFile(new File([png], 'a.png', { type: 'image/png' }))).toEqual({
      ok: true,
      type: 'image/png',
    });
    expect((await checkPhotoFile(new File([jpeg], 'b.jpg', { type: 'image/jpeg' }))).ok).toBe(true);
    expect((await checkPhotoFile(new File([webp], 'c.webp', { type: 'image/webp' }))).ok).toBe(
      true,
    );
  });

  it('refuses unsafe types, disguised files, empty and oversized files', async () => {
    const svg = new File(['<svg onload="alert(1)"/>'], 'x.svg', { type: 'image/svg+xml' });
    expect(await checkPhotoFile(svg)).toMatchObject({ ok: false, error: /csak JPG, PNG/ });
    const html = new File(['<script>alert(1)</script>'], 'kep.jpg', { type: 'image/jpeg' });
    expect(await checkPhotoFile(html)).toMatchObject({ ok: false, error: /tartalma nem/ });
    expect(await checkPhotoFile(new File([], 'ures.png', { type: 'image/png' }))).toMatchObject({
      ok: false,
      error: /üres/,
    });
    const big = new File([png, new Uint8Array(MAX_PHOTO_BYTES)], 'nagy.png', {
      type: 'image/png',
    });
    expect(await checkPhotoFile(big)).toMatchObject({ ok: false, error: /túl nagy/ });
  });

  it('derives stable, unique photo IDs from file names', () => {
    expect(photoIdFromName('Nagyi a Balatonnál.JPG', new Set())).toBe('nagyi-a-balatonnal');
    expect(photoIdFromName('kert.png', new Set(['kert', 'kert-2']))).toBe('kert-3');
    expect(photoIdFromName('😀.png', new Set())).toBe('foto');
  });

  it('resolves foto: paths through revocable object URLs, never the network', () => {
    const create = vi.fn(() => 'blob:helyi-1');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));

    expect(resolveAssetPath('foto:kert', '/')).toBe(MISSING_IMAGE_URL);
    registerPhotoUrl('kert', new Blob([png]));
    expect(resolveAssetPath('foto:kert', '/')).toBe('blob:helyi-1');
    expect(getPhotoUrl('kert')).toBe('blob:helyi-1');
    revokePhotoUrl('kert');
    expect(revoke).toHaveBeenCalledWith('blob:helyi-1');
    expect(resolveAssetPath('foto:kert', '/')).toBe(MISSING_IMAGE_URL);
    expect(resolveAssetPath('assets/pixel/bagoly.svg', '/')).toBe('/assets/pixel/bagoly.svg');
    vi.unstubAllGlobals();
  });
});
