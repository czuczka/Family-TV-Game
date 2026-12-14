import { expect, test } from '@playwright/test';
import { collectErrors, openSetup, waitSettled } from './helpers';

test('free play: pick games round by round, use a hint, reveal by voice, then finish', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openSetup(page, { games: ['Képbeszéd', 'Mire való ez?'], rounds: 'free' });
  await page.getByRole('button', { name: 'Játék indítása' }).click();

  await expect(page.getByRole('heading', { name: 'Melyik játék jöjjön?' })).toBeVisible();
  await page.getByRole('button', { name: /^Képbeszéd/ }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await expect(page.getByText('1. kör · Szabad játék')).toBeVisible();

  // The hint is optional and never reveals the answer.
  await expect(page.locator('.hint-card')).toHaveCount(0);
  await page.getByRole('button', { name: 'Segítség' }).click();
  await expect(page.locator('.hint-card')).toBeVisible();
  await expect(page.locator('.round-panel.is-revealed, .accepted-answers')).toHaveCount(0);

  // One host action reveals; nothing advances by itself.
  await waitSettled(page);
  await page.keyboard.press('Space');
  await expect(page.locator('.round-panel.is-revealed')).toBeVisible();
  await page.getByRole('button', { name: 'Következő játék' }).click();

  await expect(page.getByRole('heading', { name: 'Melyik játék jöjjön?' })).toBeVisible();
  await page.getByRole('button', { name: /^Mire való ez\?/ }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await expect(page.locator('.object-frame img')).toHaveAttribute(
    'alt',
    'Egy ismeretlen tárgy fényképe',
  );
  await page.getByRole('button', { name: 'Megoldás' }).click();
  await expect(page.locator('.round-panel.is-revealed')).toBeVisible();
  await page.getByRole('button', { name: 'Következő játék' }).click();

  await page.getByRole('button', { name: 'Játék befejezése' }).click();
  await expect(page.getByRole('heading', { name: 'Szép játék volt!' })).toBeVisible();
  await expect(page.getByText('2 kört játszottatok végig együtt.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a missing object image shows a neutral notice and can be skipped', async ({ page }) => {
  await page.route('**/assets/object/**', (route) => route.abort());
  await openSetup(page, { games: ['Mire való ez?'], rounds: 'free' });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: /^Mire való ez\?/ }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();

  const fallback = page.getByTestId('image-fallback');
  await expect(fallback).toBeVisible();
  await expect(fallback).toHaveText(/A kép most nem tölthető be\./);
  await expect(page.locator('.round-panel.is-revealed')).toHaveCount(0);

  await fallback.getByRole('button', { name: 'Kör kihagyása' }).click();
  await expect(page.getByRole('heading', { name: 'Melyik játék jöjjön?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mire való ez\?/ })).toContainText('új kérdés');
});

test('free-play picker fits the TV without scrolling', async ({ page }) => {
  await openSetup(page, { rounds: 'free' });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await expect(page.getByRole('heading', { name: 'Melyik játék jöjjön?' })).toBeVisible();
  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));
  expect(overflow).toEqual({ horizontal: false, vertical: false });
});
