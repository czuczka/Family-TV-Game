import { expect, test, type Page } from '@playwright/test';
import { collectErrors, finishChallengeVerbally, openSetup } from './helpers';

/** Records requests that leave the local app, plus local responses that failed. */
function watchNetwork(page: Page, origin: string) {
  const foreign: string[] = [];
  const failed: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(origin) && !/^(blob|data):/.test(url)) foreign.push(url);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => failed.push(`failed ${request.url()}`));
  return { foreign, failed };
}

/** The page itself must never scroll on a TV; long content may only scroll inside its card. */
async function expectNoPageOverflow(page: Page, where: string) {
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow, where).toEqual({ horizontal: false, vertical: false });
}

test('a 20-round Családi session finishes offline-safe, without repeats or broken images', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  const network = watchNetwork(page, new URL(baseURL!).origin);
  await openSetup(page, { rounds: 20 });
  await expect(page.getByText(/csak \d+ különböző kérdés jut/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  const screen = page.locator('.game-screen');
  const schedule = await page.evaluate(() => {
    const serialized = localStorage.getItem('csaladi-vetelkedo.session.v1');
    return serialized ? (JSON.parse(serialized) as { schedule: string[] }).schedule : [];
  });
  expect(schedule).toHaveLength(20);
  expect(new Set(schedule).size).toBe(20);
  for (let round = 1; round <= 20; round += 1) {
    await expect(page.getByLabel(`${round}. kör a 20-ból`)).toBeVisible();
    await page.getByRole('button', { name: 'Kezdődhet' }).click();
    await expect(screen).toHaveAttribute('data-phase', 'challenge');
    const gameId = (await screen.getAttribute('data-game-id'))!;
    if (gameId === 'memory') {
      await expect(page.getByTestId('memory-scene').getByRole('img')).toBeVisible();
      await page.getByRole('button', { name: 'Jöhet a kérdés' }).click();
    }
    await expect(page.getByTestId('image-fallback')).toHaveCount(0);
    await expectNoPageOverflow(page, `${schedule[round - 1]} challenge`);
    await finishChallengeVerbally(page, gameId);
    await expect(page.locator('.round-panel.is-revealed')).toBeVisible();
    await expect(page.getByTestId('image-fallback')).toHaveCount(0);
    await expectNoPageOverflow(page, `${schedule[round - 1]} reveal`);
    await page.getByRole('button', { name: round === 20 ? 'Eredmények' : 'Következő kör' }).click();
  }

  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  await expect(page.getByText('20 kört játszottatok végig együtt.')).toBeVisible();
  expect(network.foreign).toEqual([]);
  expect(network.failed).toEqual([]);
  expect(errors).toEqual([]);
});

test('the static build works from a subfolder, as on GitHub Pages', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  // Serve dist/ under /vetelkedo/ by forwarding each request to the preview server root.
  await page.route(`${origin}/vetelkedo/**`, async (route) => {
    const target = route.request().url().replace('/vetelkedo/', '/');
    await route.fulfill({ response: await route.fetch({ url: target }) });
  });
  const errors = collectErrors(page);
  const network = watchNetwork(page, origin);
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith(origin) && !url.startsWith(`${origin}/vetelkedo/`)) outside.push(url);
  });

  await page.goto('/vetelkedo/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await expect(page.locator('.game-screen')).toHaveAttribute('data-phase', 'challenge');
  await expect(page.getByTestId('image-fallback')).toHaveCount(0);

  expect(outside).toEqual([]);
  expect(network.foreign).toEqual([]);
  expect(network.failed).toEqual([]);
  expect(errors).toEqual([]);
  // Photo preloads may still be in flight through the forwarding route when the test ends.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
