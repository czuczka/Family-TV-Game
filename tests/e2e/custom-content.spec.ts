import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { collectErrors } from './helpers';

const templateText = readFileSync('src/content/templates/sablon-csomag.json', 'utf-8');

/** A real 1×1 PNG, so the browser can decode and pixelate it. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const photoPack = {
  schemaVersion: 1,
  id: 'csaladi-fotok',
  titleHu: 'Családi fotók',
  questions: [
    {
      id: 'csalad-pixel-kert',
      gameId: 'pixel',
      promptHu: 'Mi rejtőzik a pixelek mögött?',
      difficulty: 'easy',
      tags: [],
      imageAssetId: 'csalad-kert-foto',
      answerHu: 'A mi kertünk',
    },
  ],
  assets: [{ id: 'csalad-kert-foto', path: 'foto:kert', altHu: 'Családi fotó' }],
};

/** Every request must stay on the local app; blob: and data: never hit the network. */
function collectForeignRequests(page: Page, baseURL: string): string[] {
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(baseURL) && !/^(blob|data):/.test(url)) foreign.push(url);
  });
  return foreign;
}

async function openContent(page: Page) {
  await page.getByRole('button', { name: 'Saját kérdések' }).click();
  await expect(page.getByRole('heading', { name: 'Saját kérdések', level: 1 })).toBeVisible();
}

async function importPack(page: Page, data: unknown, name: string) {
  await page.getByLabel('Kérdéscsomag fájl').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await page.getByRole('button', { name: 'Hozzáadás', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('csaladi-vetelkedo-photos');
      request.onsuccess = request.onerror = request.onblocked = resolve;
    });
  });
  await page.reload();
});

test('a family photo pack survives a reload and plays as a Pixeltipp round', async ({
  page,
  baseURL,
}) => {
  const errors = collectErrors(page);
  const foreign = collectForeignRequests(page, baseURL!);
  await openContent(page);

  await page.getByLabel('Családi fotók').setInputFiles({
    name: 'kert.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByRole('list', { name: 'Fotótár' }).getByText('foto:kert')).toBeVisible();
  await importPack(page, photoPack, 'csaladi-fotok.json');
  await expect(page.getByRole('list', { name: 'Saját csomagok' })).toContainText('Családi fotók');

  // Photo (IndexedDB) and pack (localStorage) are both still there after a reload.
  await page.reload();
  await openContent(page);
  await expect(page.getByRole('list', { name: 'Fotótár' }).getByText('foto:kert')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Saját csomagok' })).toContainText('Családi fotók');

  // Only the family pack feeds Pixeltipp now.
  await page
    .getByRole('list', { name: 'Beépített csomagok' })
    .getByRole('checkbox', { name: /Pixeltipp/ })
    .uncheck();
  await page.getByRole('button', { name: 'Kész' }).click();

  await page.getByRole('button', { name: 'Játék indítása' }).click();
  for (const tile of await page.locator('.game-tile').all()) {
    const keep = (await tile.textContent())?.includes('Pixeltipp') ?? false;
    if ((await tile.getAttribute('aria-pressed')) !== String(keep)) await tile.click();
    await expect(tile).toHaveAttribute('aria-pressed', String(keep));
  }
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await expect(page.getByLabel('1. kör az 1-ből')).toBeVisible();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await expect(page.locator('.pixel-canvas-frame')).toHaveAttribute('data-status', 'ready');
  await page.getByRole('button', { name: 'Megoldás' }).click();
  await expect(page.getByRole('img', { name: 'A megfejtés: A mi kertünk' })).toBeVisible();

  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});

test('a broken pack is explained and the template imports cleanly', async ({ page }) => {
  await openContent(page);
  await page.getByLabel('Kérdéscsomag fájl').setInputFiles({
    name: 'hibas.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ "schemaVersion": 1, "id": "hibas", }'),
  });
  await expect(page.getByRole('alert')).toContainText('nem érvényes JSON (1. sor');
  await page.getByRole('button', { name: 'Bezárás' }).click();

  await page.getByLabel('Kérdéscsomag fájl').setInputFiles({
    name: 'sablon.json',
    mimeType: 'application/json',
    buffer: Buffer.from(templateText),
  });
  const preview = page.getByRole('region', { name: /Előnézet/ });
  await expect(preview).toContainText('11 kérdés');
  await expect(preview.getByRole('row')).toHaveCount(12);
  await preview.getByRole('button', { name: 'Hozzáadás', exact: true }).click();

  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });

  const download = page.waitForEvent('download');
  await page
    .getByRole('list', { name: 'Saját csomagok' })
    .getByRole('button', { name: 'Exportálás' })
    .click();
  expect((await download).suggestedFilename()).toBe('sablon-csomag.json');
});
