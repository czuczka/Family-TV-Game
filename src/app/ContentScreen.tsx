import { useCallback, useRef, useState, type ChangeEvent, type Ref } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  MAX_PACK_BYTES,
  packFileName,
  serializePack,
  type PackImport,
} from '../content/packImport';
import type { Difficulty, QuestionPack } from '../content/schemas';
import { familyExamplePack, packTemplate } from '../content/templates';
import authoringGuide from '../../docs/sajat-kerdesek.md?raw';
import { PLAYABLE_GAME_IDS, getGameDefinition } from '../games/registry';
import { downloadText } from '../services/download';
import { readBlobText } from '../services/fileRead';
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '../services/photoLibrary';
import { useContentLibrary } from './contentContext';

const DIFFICULTY_LABELS: ReadonlyArray<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Könnyű' },
  { id: 'medium', label: 'Közepes' },
  { id: 'hard', label: 'Nehéz' },
];

type PendingDelete =
  | Readonly<{ kind: 'pack'; id: string; title: string }>
  | Readonly<{ kind: 'photo'; id: string; title: string }>;

/** Files are read here, in the browser; nothing is uploaded anywhere. */
async function readPackFile(file: File): Promise<string | { error: string }> {
  if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
    return { error: `${file.name}: csak .json kérdéscsomag tölthető be.` };
  }
  if (file.size > MAX_PACK_BYTES) {
    return { error: `${file.name}: túl nagy, legfeljebb ${MAX_PACK_BYTES / 1_000_000} MB lehet.` };
  }
  try {
    return await readBlobText(file);
  } catch {
    return { error: `${file.name}: a fájl nem olvasható.` };
  }
}

function questionCountLabel(count: number): string {
  return `${count} kérdés`;
}

function PackPreview({
  ref,
  result,
  onConfirm,
  onCancel,
  photoIds,
}: Readonly<{
  ref: Ref<HTMLElement>;
  result: Extract<PackImport, { ok: true }>;
  onConfirm: () => void;
  onCancel: () => void;
  photoIds: ReadonlySet<string>;
}>) {
  const { pack, summary, replaces } = result;
  const missingPhotos = summary.photoIds.filter((id) => !photoIds.has(id));
  const games = PLAYABLE_GAME_IDS.filter((gameId) => summary.byGame[gameId]);

  return (
    <section ref={ref} className="content-preview" aria-labelledby="pack-preview-title">
      <h2 id="pack-preview-title">Előnézet: {pack.titleHu}</h2>
      <p>
        {questionCountLabel(summary.questionCount)} · {summary.assetCount} kép
        {replaces ? ' · a korábbi, azonos azonosítójú csomag helyére kerül' : ''}
      </p>
      <table className="content-counts">
        <thead>
          <tr>
            <th scope="col">Játék</th>
            {DIFFICULTY_LABELS.map((difficulty) => (
              <th scope="col" key={difficulty.id}>
                {difficulty.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {games.map((gameId) => {
            const game = getGameDefinition(gameId);
            const counts = summary.byGame[gameId];
            return (
              <tr key={gameId}>
                <th scope="row">
                  <span aria-hidden="true">{game.icon}</span> {game.labelHu}
                </th>
                {DIFFICULTY_LABELS.map((difficulty) => (
                  <td key={difficulty.id}>{counts?.[difficulty.id] ?? 0}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {missingPhotos.length > 0 ? (
        <p className="content-warning" role="status">
          Ezek a fotók még hiányoznak a fotótárból:{' '}
          {missingPhotos.map((id) => `foto:${id}`).join(', ')}. A csomag így is hozzáadható; a
          hiányzó kép helyén a játék figyelmeztetést mutat, és a kör kihagyható.
        </p>
      ) : null}
      <div className="content-actions">
        <button className="primary-button" type="button" onClick={onConfirm}>
          {replaces ? 'Csere' : 'Hozzáadás'}
        </button>
        <button className="secondary-button" type="button" onClick={onCancel}>
          Mégsem
        </button>
      </div>
    </section>
  );
}

export function ContentScreen({ onBack }: Readonly<{ onBack: () => void }>) {
  const library = useContentLibrary();
  const [check, setCheck] = useState<PackImport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [photoErrors, setPhotoErrors] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const packInput = useRef<HTMLInputElement>(null);
  // The check result appears at the top of the scrolling panel; bring it into view.
  const revealRef = useCallback((node: HTMLElement | null) => {
    node?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const photoInput = useRef<HTMLInputElement>(null);

  const photoIds = new Set(library.photos.map((photo) => photo.id));
  const exampleInstalled = library.customPacks.some((pack) => pack.id === familyExamplePack.id);

  const install = (pack: Readonly<QuestionPack>, replaces: boolean) => {
    if (library.installPack(pack)) {
      setCheck(null);
      setNotice(`${replaces ? 'Lecserélve' : 'Hozzáadva'}: ${pack.titleHu}.`);
    } else {
      setCheck({
        ok: false,
        errors: [
          'A böngésző nem engedte elmenteni a csomagot (betelt a tárhely?). Semmi sem változott.',
        ],
      });
    }
  };

  const onPackFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setNotice(null);
    const text = await readPackFile(file);
    setCheck(
      typeof text === 'string' ? library.checkImport(text) : { ok: false, errors: [text.error] },
    );
  };

  const onPhotoFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    setBusy(true);
    const result = await library.addPhotos(files);
    setBusy(false);
    setPhotoErrors(result.errors);
    if (result.added.length > 0) {
      setNotice(`Új fotó: ${result.added.map((id) => `foto:${id}`).join(', ')}.`);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { kind, id, title } = pendingDelete;
    setPendingDelete(null);
    const ok = kind === 'pack' ? library.removePack(id) : await library.removePhoto(id);
    setNotice(ok ? `Törölve: ${title}.` : 'A törlés nem sikerült; semmi sem változott.');
  };

  const packRow = (pack: Readonly<QuestionPack>, custom: boolean) => {
    const enabled = !library.disabledPackIds.has(pack.id);
    return (
      <li key={pack.id} className="content-pack">
        <label className="settings-switch">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => {
              if (!library.setPackEnabled(pack.id, event.target.checked)) {
                setNotice('A beállítást nem sikerült elmenteni.');
              }
            }}
          />
          <span>
            {pack.titleHu}
            <small>{questionCountLabel(pack.questions.length)}</small>
          </span>
        </label>
        {custom ? (
          <span className="content-pack-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={() => downloadText(packFileName(pack), serializePack(pack))}
            >
              Exportálás
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setPendingDelete({ kind: 'pack', id: pack.id, title: pack.titleHu })}
            >
              Törlés
            </button>
          </span>
        ) : null}
      </li>
    );
  };

  return (
    <section className="tv-stage settings-screen content-screen" aria-labelledby="content-title">
      <header className="game-header">
        <button className="icon-button" type="button" onClick={onBack}>
          Vissza
        </button>
        <p>Saját kérdések</p>
      </header>

      <div className="settings-content">
        <h1 id="content-title" className="screen-title">
          Saját kérdések
        </h1>
        {notice ? (
          <p className="content-notice" role="status">
            {notice}
          </p>
        ) : null}
        {library.droppedPacks > 0 ? (
          <p className="content-warning" role="status">
            {library.droppedPacks} korábban mentett csomag sérült vagy elavult volt, ezért kimaradt.
          </p>
        ) : null}

        {check && !check.ok ? (
          <section
            ref={revealRef}
            className="content-errors"
            role="alert"
            aria-labelledby="pack-error-title"
          >
            <h2 id="pack-error-title">A csomag nem tölthető be</h2>
            <p>
              A meglévő kérdések érintetlenek maradtak. Javítsátok a fájlt, és próbáljátok újra:
            </p>
            <ul>
              {check.errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
            <button className="secondary-button" type="button" onClick={() => setCheck(null)}>
              Bezárás
            </button>
          </section>
        ) : null}
        {check?.ok ? (
          <PackPreview
            ref={revealRef}
            result={check}
            photoIds={photoIds}
            onCancel={() => setCheck(null)}
            onConfirm={() => install(check.pack, check.replaces)}
          />
        ) : null}

        <div className="settings-panel">
          <fieldset className="settings-group">
            <legend>Gyors kezdés</legend>
            <ol className="content-steps">
              <li>
                <span>Próbáljátok ki a semleges családi példacsomagot.</span>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={exampleInstalled}
                  onClick={() => {
                    const result = library.checkImport(serializePack(familyExamplePack));
                    if (result.ok) install(result.pack, false);
                    else setCheck(result);
                  }}
                >
                  {exampleInstalled ? 'Példacsomag hozzáadva' : 'Példacsomag hozzáadása'}
                </button>
              </li>
              <li>
                <span>Töltsétek le a sablont: minden játékhoz van benne egy működő példa.</span>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    downloadText(packFileName(packTemplate), serializePack(packTemplate))
                  }
                >
                  Sablon letöltése
                </button>
              </li>
              <li>
                <span>
                  Írjátok át szövegszerkesztőben (új <code>id</code>-kkal), majd töltsétek be.
                </span>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => packInput.current?.click()}
                >
                  Csomag betöltése
                </button>
                <input
                  ref={packInput}
                  className="visually-hidden"
                  type="file"
                  accept=".json,application/json"
                  aria-label="Kérdéscsomag fájl"
                  onChange={(event) => void onPackFile(event)}
                />
              </li>
            </ol>
            <p className="settings-note">
              A részletes leírást szövegfájlként is letölthetitek. A fájlokat a játék csak ezen a
              gépen olvassa be, sehová nem tölti fel.
            </p>
            <button
              className="secondary-button"
              type="button"
              onClick={() =>
                downloadText('sajat-kerdesek-leiras.md', authoringGuide, 'text/markdown')
              }
            >
              Részletes leírás letöltése
            </button>
          </fieldset>

          <fieldset className="settings-group">
            <legend>Csomagok</legend>
            <p className="settings-note">Csak a bekapcsolt csomagok kérdései kerülnek játékba.</p>
            <ul className="content-pack-list" aria-label="Beépített csomagok">
              {library.bundledPacks.map((pack) => packRow(pack, false))}
            </ul>
            {library.customPacks.length > 0 ? (
              <ul className="content-pack-list" aria-label="Saját csomagok">
                {library.customPacks.map((pack) => packRow(pack, true))}
              </ul>
            ) : (
              <p className="settings-note">Még nincs saját csomag.</p>
            )}
          </fieldset>
        </div>

        <fieldset className="settings-group content-photos">
          <legend>Családi fotók</legend>
          <p className="settings-note">
            {library.photosPersistent
              ? 'A fotók csak ebben a böngészőben, ezen a gépen tárolódnak, sehová nem kerülnek fel.'
              : 'Ez a böngésző most nem enged tartós tárolást: a fotók csak az oldal bezárásáig maradnak meg, és sehová nem kerülnek fel.'}{' '}
            JPG, PNG vagy WebP, legfeljebb {MAX_PHOTO_BYTES / 1024 / 1024} MB. Csomagban így
            hivatkozhattok rájuk: <code>"path": "foto:azonosito"</code>. Az exportált csomag a
            fotókat nem tartalmazza.
          </p>
          <button
            className="secondary-button"
            type="button"
            disabled={busy}
            onClick={() => photoInput.current?.click()}
          >
            {busy ? 'Mentés…' : 'Fotók hozzáadása'}
          </button>
          <input
            ref={photoInput}
            className="visually-hidden"
            type="file"
            multiple
            accept={PHOTO_TYPES.join(',')}
            aria-label="Családi fotók"
            onChange={(event) => void onPhotoFiles(event)}
          />
          {photoErrors.length > 0 ? (
            <ul className="content-warning" role="alert">
              {photoErrors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          ) : null}
          {library.photos.length > 0 ? (
            <ul className="content-photo-grid" aria-label="Fotótár">
              {library.photos.map((photo) => (
                <li key={photo.id}>
                  <img src={photo.url} alt={photo.name} />
                  <code>foto:{photo.id}</code>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() =>
                      setPendingDelete({ kind: 'photo', id: photo.id, title: `foto:${photo.id}` })
                    }
                  >
                    Törlés
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </fieldset>
      </div>

      <footer className="host-bar">
        <span />
        <p>Minden saját kérdés és fotó csak ezen a gépen marad.</p>
        <button className="primary-button" type="button" onClick={onBack}>
          Kész
        </button>
      </footer>

      {pendingDelete ? (
        <ConfirmDialog
          title={`Biztosan törlitek: ${pendingDelete.title}?`}
          detail={
            pendingDelete.kind === 'pack'
              ? 'A csomag kérdései eltűnnek ebből a böngészőből. Ha exportáltátok, később újra betölthető.'
              : 'A fotó törlődik ebből a böngészőből; a rá hivatkozó körök helyén figyelmeztetés jelenik meg.'
          }
          confirmLabel="Törlés"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </section>
  );
}
