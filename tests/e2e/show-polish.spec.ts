import { expect, test, type Page } from '@playwright/test';
import { collectErrors, openSetup } from './helpers';

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });
}

/** Every header element sits fully inside the viewport (nothing clipped off the TV edge). */
async function headerFits(page: Page) {
  const clipped = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll('.game-header > *'))
        .map((element) => element.getBoundingClientRect())
        .filter((box) => box.left < 0 || box.right > window.innerWidth + 0.5).length,
  );
  expect(clipped).toBe(0);
}

test('settings persist across a reload and apply to the page', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByRole('button', { name: 'Beállítások' }).click();
  await noOverflow(page);
  await page.getByRole('checkbox', { name: 'Hangeffektek' }).uncheck();
  await page.getByRole('checkbox', { name: 'Erősebb kontraszt' }).check();
  await page.getByRole('button', { name: 'Kevesebb mozgás' }).click();
  await page.getByRole('checkbox', { name: /Játékválasztó forgó/ }).uncheck();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.getByRole('button', { name: 'Beállítások' }).click();
  await expect(page.getByRole('checkbox', { name: 'Hangeffektek' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Erősebb kontraszt' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Kevesebb mozgás' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('slider')).toBeDisabled();
  await page.getByRole('button', { name: 'Kész' }).click();

  // Corrupt preferences fall back to defaults instead of breaking the app.
  await page.evaluate(() => localStorage.setItem('csaladi-vetelkedo.preferences.v1', '{bad'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'normal');
  expect(errors).toEqual([]);
});

test('the operating system reduced-motion setting stops the game reel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSetup(page, { games: ['Pixeltipp', 'Igaz vagy kamu?'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  const wheel = page.getByTestId('game-wheel');
  await expect(wheel).not.toHaveClass(/is-spinning/);
  const target = await wheel.getAttribute('data-target');
  await expect(page.locator('.game-screen')).toHaveAttribute('data-game-id', target ?? '');
});

test('the animated reel lands on the scheduled game', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSetup(page, { games: ['Pixeltipp', 'Igaz vagy kamu?', 'Képbeszéd'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  const wheel = page.getByTestId('game-wheel');
  await expect(wheel).toHaveClass(/is-spinning/);
  await expect(wheel).toHaveAttribute(
    'data-target',
    (await page.locator('.game-screen').getAttribute('data-game-id')) ?? '',
  );
});

test('refresh during challenge, reveal and scoring resumes paused at the same step', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
  await page.getByRole('button', { name: /^Csapatok/ }).click();
  await page.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }).check();
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();

  const screen = page.locator('.game-screen');
  const pause = page.getByRole('dialog', { name: 'A játék szünetel' });
  const reloadAndResume = async (phase: string) => {
    await page.reload();
    await page.getByRole('button', { name: 'Folytatás' }).click();
    await expect(pause).toBeVisible();
    await expect(screen).toHaveAttribute('data-phase', phase);
    await pause.getByRole('button', { name: 'Folytatás' }).click();
    await expect(pause).toHaveCount(0);
  };

  await reloadAndResume('challenge');
  await page.getByRole('button', { name: 'Megoldás' }).click();
  await reloadAndResume('reveal');
  await page.getByRole('button', { name: 'Pontozás' }).click();
  await page.getByRole('button', { name: '+50' }).first().click();
  await reloadAndResume('scoring');
  await expect(page.getByLabel('Pontállás')).toContainText('50');
  await page.getByRole('button', { name: 'Következő kör' }).click();
  await reloadAndResume('intro');
  expect(errors).toEqual([]);
});

test('a double click never skips the reveal or the scoring step', async ({ page }) => {
  await openSetup(page, { games: ['Igaz vagy kamu?'], rounds: 5 });
  await page.getByRole('button', { name: /^Csapatok/ }).click();
  await page.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }).check();
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).dblclick();
  const screen = page.locator('.game-screen');
  await expect(screen).toHaveAttribute('data-phase', 'challenge');

  await page.getByRole('button', { name: 'Megoldás' }).dblclick();
  await expect(screen).toHaveAttribute('data-phase', 'reveal');
  await page.getByRole('button', { name: 'Pontozás' }).dblclick();
  await expect(screen).toHaveAttribute('data-phase', 'scoring');
  await page.waitForTimeout(500);
  await expect(screen).toHaveAttribute('data-phase', 'scoring');
});

test('the abandon dialog is the only confirmation, and Esc cancels it', async ({ page }) => {
  await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kilépés' }).click();
  const dialog = page.getByRole('dialog', { name: 'Kiléptek a játékból?' });
  await expect(page.getByRole('button', { name: 'Mégsem' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'A játék szünetel' })).toHaveCount(0);

  // A paused game is not thrown away by starting a new one without asking.
  await page.reload();
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await expect(page.getByRole('dialog', { name: 'Új játékot kezdtek?' })).toBeVisible();
  await page.getByRole('button', { name: 'Mégsem' }).click();
  await expect(page.getByRole('button', { name: 'Folytatás' })).toBeVisible();
});

test.describe('without fullscreen or audio support', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
      // @ts-expect-error -- simulate a browser without Web Audio
      delete window.AudioContext;
      // @ts-expect-error -- simulate a browser without Web Audio
      delete window.webkitAudioContext;
    });
  });

  test('the game stays fully playable and explains the fallbacks', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Beállítások' }).click();
    await expect(page.getByText(/A teljes képernyő itt nem érhető el/)).toBeVisible();
    await expect(page.getByText(/nem tud hangot lejátszani/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hangpróba' })).toBeDisabled();
    await page.getByRole('button', { name: 'Kész' }).click();

    await openSetup(page, { games: ['Pixeltipp'], rounds: 5 });
    await page.getByRole('button', { name: 'Játék indítása' }).click();
    await expect(page.getByRole('button', { name: 'Teljes képernyő (F)' })).toHaveCount(0);
    await page.keyboard.press('f');
    await page.keyboard.press('m');
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    await page.getByRole('button', { name: 'Megoldás' }).click();
    await expect(page.locator('.game-screen')).toHaveAttribute('data-phase', 'reveal');
    expect(errors).toEqual([]);
  });
});

test('eight players with long Hungarian names fit the header and the summary', async ({ page }) => {
  const errors = collectErrors(page);
  await openSetup(page, { games: ['Igaz vagy kamu?'], rounds: 5 });
  await page.getByRole('button', { name: /^Egyéni/ }).click();
  const addPlayer = page.getByRole('button', { name: '+ Új játékos' });
  while ((await addPlayer.count()) > 0) await addPlayer.click();
  await expect(page.getByLabel('8. játékos neve')).toBeVisible();
  const names = [
    'Őrültfürgeűrhajós Zsófi',
    'Nagyszerű Árvíztűrő',
    'Kőszegi Gyűrűsféreg',
    'Öreg Hűtőszekrényes',
    'Bűvös Kockás Ödön',
    'Szélsebes Űrkutató',
    'Ügyeskezű Józsefné',
    'Csodálatosan Hosszú',
  ];
  for (const [index, name] of names.entries()) {
    await page.getByLabel(`${index + 1}. játékos neve`).fill(name);
  }
  await page.getByRole('checkbox', { name: /Pontozás bekapcsolása/ }).check();
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  await noOverflow(page);
  await headerFits(page);
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await noOverflow(page);
  await headerFits(page);
  await page.getByRole('button', { name: 'Megoldás' }).click();
  await page.getByRole('button', { name: 'Pontozás' }).click();
  await noOverflow(page);
  // Every row stays reachable inside the reveal card, and the card never covers the header.
  await page.getByRole('group', { name: names[7] }).getByRole('button', { name: '+25' }).click();
  await expect(page.getByLabel('Pontállás')).toContainText('25');
  const panelTop = await page
    .locator('.round-panel')
    .evaluate((el) => el.getBoundingClientRect().top);
  const headerBottom = await page
    .locator('.game-header')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  expect(panelTop).toBeGreaterThanOrEqual(headerBottom);

  await page.getByRole('button', { name: 'Következő kör' }).click();
  for (let round = 2; round <= 5; round += 1) {
    await page.getByRole('button', { name: 'Kör kihagyása' }).click();
  }
  await expect(page.getByRole('list', { name: 'Végeredmény' }).locator('li')).toHaveCount(8);
  await expect(page.getByText(`Győztes: ${names[7]}`)).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});
