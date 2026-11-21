import { expect, test } from '@playwright/test';

test('the Hungarian home screen fits the TV viewport without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'A Nagy Családi Vetélkedő' })).toBeVisible();
  await expect(page.getByText('Egy eszköz · Közös játék · Telefonok nélkül')).toBeVisible();

  const overflow = await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    vertical: document.documentElement.scrollHeight > document.documentElement.clientHeight,
  }));

  expect(overflow).toEqual({ horizontal: false, vertical: false });
  expect(errors).toEqual([]);
});
