import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../../src/app/App';
import { ContentProvider } from '../../src/app/ContentProvider';
import { ContentScreen } from '../../src/app/ContentScreen';
import { serializePack } from '../../src/content/packImport';
import { familyExamplePack, packTemplate } from '../../src/content/templates';
import { createSession } from '../../src/engine/session';
import { createMemoryPhotoStore, getPhotoUrl } from '../../src/services/photoLibrary';
import { saveSession } from '../../src/services/sessionStorage';
import { makeSettings } from './helpers';

const CONTENT_KEY = 'csaladi-vetelkedo.content.v1';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

type StoredContent = { packs: { id: string }[]; disabledPackIds: string[] };
const storedContent = () => JSON.parse(localStorage.getItem(CONTENT_KEY)!) as StoredContent;
const revokeObjectURL = vi.fn();

const network = {
  fetch: vi.fn(),
  beacon: vi.fn(),
  xhr: vi.fn(),
};

beforeEach(() => {
  localStorage.clear();
  let next = 0;
  vi.stubGlobal('fetch', network.fetch);
  vi.spyOn(XMLHttpRequest.prototype, 'open').mockImplementation(network.xhr);
  Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: network.beacon });
  Object.assign(URL, {
    createObjectURL: vi.fn(() => `blob:teszt-${(next += 1)}`),
    revokeObjectURL,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  network.fetch.mockReset();
  network.beacon.mockReset();
  network.xhr.mockReset();
});

function renderScreen(storage: Storage = localStorage) {
  return render(
    <ContentProvider
      storage={storage}
      photoLibrary={{ store: createMemoryPhotoStore(), photos: [] }}
    >
      <ContentScreen onBack={() => {}} />
    </ContentProvider>,
  );
}

function choosePackFile(text: string, name = 'csomag.json', type = 'application/json') {
  const file = new File([text], name, { type });
  fireEvent.change(screen.getByLabelText('Kérdéscsomag fájl'), { target: { files: [file] } });
}

function customList() {
  return screen.queryByRole('list', { name: 'Saját csomagok' });
}

it('previews a valid pack with counts by game and difficulty, then saves it', async () => {
  renderScreen();
  choosePackFile(serializePack(packTemplate));

  const preview = await screen.findByRole('region', { name: /Előnézet: Sablon/ });
  expect(within(preview).getByText(/11 kérdés · 4 kép/)).toBeInTheDocument();
  const pixelRow = within(preview).getByRole('row', { name: /Pixeltipp/ });
  expect(
    within(pixelRow)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['1', '0', '0']);
  expect(customList()).not.toBeInTheDocument();

  fireEvent.click(within(preview).getByRole('button', { name: 'Hozzáadás' }));
  expect(within(customList()!).getByText(packTemplate.titleHu)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Hozzáadva');
  expect(storedContent().packs[0].id).toBe(packTemplate.id);

  // Loading the same pack again offers a replacement instead of a duplicate.
  choosePackFile(serializePack(packTemplate));
  fireEvent.click(await screen.findByRole('button', { name: 'Csere' }));
  expect(within(customList()!).getAllByRole('listitem')).toHaveLength(1);
});

it('shows Hungarian errors for a broken file and leaves the library untouched', async () => {
  localStorage.setItem(
    CONTENT_KEY,
    JSON.stringify({ packs: [familyExamplePack], disabledPackIds: [] }),
  );
  const before = localStorage.getItem(CONTENT_KEY);
  renderScreen();

  choosePackFile('{ "schemaVersion": 1, "id": "rossz", }');
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('A csomag nem tölthető be');
  expect(alert).toHaveTextContent(/nem érvényes JSON \(1\. sor/);
  expect(alert).toHaveTextContent('A meglévő kérdések érintetlenek maradtak');

  choosePackFile(JSON.stringify({ ...familyExamplePack, schemaVersion: 3 }));
  expect(await screen.findByText(/3 sémaverzióval/)).toBeInTheDocument();

  choosePackFile('nem json', 'kep.png', 'image/png');
  expect(await screen.findByText(/csak \.json/)).toBeInTheDocument();

  expect(localStorage.getItem(CONTENT_KEY)).toBe(before);
  expect(within(customList()!).getAllByRole('listitem')).toHaveLength(1);
});

it('renders imported markup as plain text', async () => {
  const { container } = renderScreen();
  const hostile = '<img src=x onerror="window.pwned=1">';
  choosePackFile(serializePack({ ...familyExamplePack, titleHu: hostile }));
  expect(await screen.findByRole('heading', { name: `Előnézet: ${hostile}` })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Hozzáadás' }));
  expect(within(customList()!).getByText(hostile)).toBeInTheDocument();
  expect(container.querySelector('img[src="x"]')).toBeNull();
});

it('keeps the old state when the browser refuses to save', async () => {
  const storage = {
    ...localStorage,
    getItem: () => null,
    setItem: () => {
      throw new DOMException('quota', 'QuotaExceededError');
    },
  } as unknown as Storage;
  renderScreen(storage);
  fireEvent.click(screen.getByRole('button', { name: 'Példacsomag hozzáadása' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('nem engedte elmenteni');
  expect(customList()).not.toBeInTheDocument();
});

it('adds the family example pack, toggles packs and deletes after confirmation', () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Példacsomag hozzáadása' }));
  expect(screen.getByRole('button', { name: 'Példacsomag hozzáadva' })).toBeDisabled();

  const familyToggle = within(customList()!).getByRole('checkbox', { name: /Családi példacsomag/ });
  fireEvent.click(familyToggle);
  expect(familyToggle).not.toBeChecked();
  const bundled = screen.getByRole('list', { name: 'Beépített csomagok' });
  fireEvent.click(within(bundled).getAllByRole('checkbox')[0]);
  expect(storedContent().disabledPackIds).toHaveLength(2);

  fireEvent.click(within(customList()!).getByRole('button', { name: 'Törlés' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Törlés' }));
  expect(customList()).not.toBeInTheDocument();
  expect(storedContent()).toMatchObject({ packs: [] });
});

it('stores valid photos locally, refuses unsafe ones and revokes URLs on delete', async () => {
  renderScreen();
  const input = screen.getByLabelText('Családi fotók');
  fireEvent.change(input, {
    target: {
      files: [
        new File([PNG], 'Nagyi kertje.png', { type: 'image/png' }),
        new File(['<svg/>'], 'rajz.svg', { type: 'image/svg+xml' }),
        new File(['<script></script>'], 'ál.jpg', { type: 'image/jpeg' }),
      ],
    },
  });

  const gallery = await screen.findByRole('list', { name: 'Fotótár' });
  expect(within(gallery).getByText('foto:nagyi-kertje')).toBeInTheDocument();
  expect(within(gallery).getByRole('img')).toHaveAttribute('src', 'blob:teszt-1');
  const errors = await screen.findByRole('alert');
  expect(errors).toHaveTextContent('rajz.svg: csak JPG, PNG vagy WebP');
  expect(errors).toHaveTextContent('ál.jpg: a fájl tartalma nem');

  fireEvent.click(within(gallery).getByRole('button', { name: 'Törlés' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Törlés' }));
  await waitFor(() => expect(screen.queryByRole('list', { name: 'Fotótár' })).toBeNull());
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:teszt-1');
  expect(getPhotoUrl('nagyi-kertje')).toBeUndefined();
});

it('warns about photos a pack needs but the library lacks', async () => {
  renderScreen();
  const withPhoto = {
    ...familyExamplePack,
    id: 'fotos',
    questions: [
      {
        id: 'fotos-pixel',
        gameId: 'pixel',
        promptHu: 'Ki van a képen?',
        difficulty: 'easy',
        tags: [],
        imageAssetId: 'fotos-kep',
        answerHu: 'Nagyi',
      },
    ],
    assets: [{ id: 'fotos-kep', path: 'foto:nagyi', altHu: 'Családi fotó' }],
  };
  choosePackFile(JSON.stringify(withPhoto));
  expect(await screen.findByText(/még hiányoznak a fotótárból: foto:nagyi/)).toBeInTheDocument();
});

it('offers the bundled authoring guide as a local download', () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const createUrl = vi.spyOn(URL, 'createObjectURL');
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Részletes leírás letöltése' }));
  expect(click).toHaveBeenCalledTimes(1);
  const blob = createUrl.mock.calls[0][0] as Blob;
  expect(blob.type).toContain('text/markdown');
  expect(blob.size).toBeGreaterThan(1000);
  expect(network.fetch).not.toHaveBeenCalled();
});

it('never contacts the network while importing packs or photos', async () => {
  renderScreen();
  choosePackFile(serializePack(packTemplate));
  fireEvent.click(await screen.findByRole('button', { name: 'Hozzáadás' }));
  fireEvent.change(screen.getByLabelText('Családi fotók'), {
    target: { files: [new File([PNG], 'a.png', { type: 'image/png' })] },
  });
  await screen.findByRole('list', { name: 'Fotótár' });
  expect(network.fetch).not.toHaveBeenCalled();
  expect(network.xhr).not.toHaveBeenCalled();
  expect(network.beacon).not.toHaveBeenCalled();
});

describe('saved games with custom questions', () => {
  function saveFamilySession() {
    localStorage.setItem(
      CONTENT_KEY,
      JSON.stringify({ packs: [familyExamplePack], disabledPackIds: [familyExamplePack.id] }),
    );
    const questions = familyExamplePack.questions.filter(
      (question) => question.gameId === 'family_vote',
    );
    saveSession(
      createSession(
        makeSettings({ gameIds: ['family_vote'], roundCount: 3 }),
        questions,
        3,
        'csalad',
      ),
    );
  }

  it('can be resumed after a reload, even with the pack switched off', () => {
    saveFamilySession();
    render(<App />);
    expect(screen.getByRole('button', { name: 'Folytatás' })).toBeInTheDocument();
  });

  it('are discarded when their pack is gone', () => {
    saveFamilySession();
    localStorage.setItem(CONTENT_KEY, JSON.stringify({ packs: [], disabledPackIds: [] }));
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Folytatás' })).toBeNull();
  });
});
