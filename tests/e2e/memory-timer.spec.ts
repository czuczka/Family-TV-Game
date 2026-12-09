import { expect, test } from '@playwright/test';
import { collectErrors, openSetup } from './helpers';

test('the observation timer pauses without extra study time and hides the scene on expiry', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.clock.install();
  await openSetup(page, { games: ['Figyeltél?'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();

  const scene = page.getByTestId('memory-scene');
  const timer = page.getByRole('timer');
  await expect(scene.getByRole('img')).toBeVisible();
  await expect(timer).toHaveAccessibleName('Hátralévő idő: 15 másodperc');

  await page.clock.fastForward(5_000);
  await expect(timer).toHaveAccessibleName('Hátralévő idő: 10 másodperc');

  // Pausing covers the scene; a long pause does not consume or add observation time.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'A játék szünetel' })).toBeVisible();
  await expect(scene.getByRole('img')).toHaveCount(0);
  await page.clock.fastForward(120_000);
  await page.getByRole('dialog').getByRole('button', { name: 'Folytatás' }).click();
  await expect(scene.getByRole('img')).toBeVisible();
  await expect(timer).toHaveAccessibleName('Hátralévő idő: 10 másodperc');

  // When time runs out the scene disappears completely and the question appears.
  await page.clock.fastForward(10_500);
  await expect(scene).toHaveCount(0);
  await expect(page.locator('.choice-card').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Megoldás' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a refresh during observation resumes paused with the remaining time', async ({ page }) => {
  await page.clock.install();
  await openSetup(page, { games: ['Figyeltél?'], rounds: 5 });
  await page.getByRole('button', { name: 'Játék indítása' }).click();
  await page.getByRole('button', { name: 'Kezdődhet' }).click();
  await page.clock.fastForward(6_000);
  await expect(page.getByRole('timer')).toHaveAccessibleName('Hátralévő idő: 9 másodperc');

  await page.reload();
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Folytatás' }).click();
  await expect(page.getByRole('dialog', { name: 'A játék szünetel' })).toBeVisible();
  await expect(page.getByTestId('memory-scene').getByRole('img')).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Folytatás' }).click();
  await expect(page.getByRole('timer')).toHaveAccessibleName('Hátralévő idő: 9 másodperc');
});
